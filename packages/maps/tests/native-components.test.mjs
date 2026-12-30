// The Native half against a recorded stand-in for
// `@maplibre/maplibre-react-native`: what each component hands the binding,
// and what reaches the app's callbacks. Drawing is the binding's job and is
// measured on an Android emulator, not here.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import React, { act, useImperativeHandle } from 'react'
import { create } from 'react-test-renderer'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))

const queries = []
const mapRef = {
  getCenter: async () => [1, 2],
  getZoom: async () => 3,
  getBearing: async () => 0,
  getPitch: async () => 0,
  getBounds: async () => [0, 0, 1, 1],
  getViewState: async () => ({}),
  project: async () => [10, 20],
  unproject: async () => [1, 2],
  queryRenderedFeatures: async (...args) => {
    queries.push(args)
    return [{ id: 1 }, { id: 1 }]
  },
}
const host = (name) =>
  function Host({ ref, children, ...props }) {
    useImperativeHandle(ref, () => (name === 'BindingMap' ? mapRef : {}), [])
    return React.createElement(name, props, children)
  }
const binding = Object.fromEntries(
  [
    'Map',
    'Camera',
    'GeoJSONSource',
    'VectorSource',
    'RasterSource',
    'RasterDEMSource',
    'ImageSource',
    'Layer',
    'Marker',
    'ViewAnnotation',
    'Images',
    'UserLocation',
  ].map((name) => [name, host(`Binding${name}`)]),
)
// The binding's position hook, answering with whatever the test sets.
let currentPosition
binding.useCurrentPosition = () => currentPosition

// The binding's one app-wide set of request rules, recorded.
const transformCalls = []
binding.TransformRequestManager = Object.fromEntries(
  [
    'addUrlTransform',
    'addUrlSearchParam',
    'addHeader',
    'removeUrlTransform',
    'removeUrlSearchParam',
    'removeHeader',
  ].map((method) => [method, (argument) => transformCalls.push([method, argument])]),
)

const reactNative = { Platform: { OS: 'android' }, View: host('View'), Text: host('Text') }

async function loadNative() {
  const result = await build({
    entryPoints: [path.join(root, 'src/index.native.ts')],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(
    (name) =>
      name === '@maplibre/maplibre-react-native'
        ? binding
        : name === 'react-native'
          ? reactNative
          : require(name),
    module,
    module.exports,
  )
  return module.exports
}

const maps = await loadNative()
const h = React.createElement
const wrap = (payload) => ({ nativeEvent: payload })

function render(element) {
  let renderer
  act(() => {
    renderer = create(element)
  })
  return renderer
}

test('Map hands the binding its label and gives callbacks the payload, not the event', async () => {
  const events = []
  const ref = React.createRef()
  const renderer = render(
    h(maps.Map, {
      ref,
      mapStyle: 'https://example.test/style.json',
      accessibilityLabel: 'Bike stations near the office',
      onPress: (e) => events.push(['press', e]),
      onLongPress: (e) => events.push(['long', e]),
      onRegionDidChange: (e) => events.push(['region', e]),
      onDidFinishLoadingMap: () => events.push(['loaded']),
    }),
  )
  const map = renderer.root.findByType('BindingMap')
  assert.equal(map.props.accessibilityLabel, 'Bike stations near the office')
  assert.equal(map.props.mapStyle, 'https://example.test/style.json')

  map.props.onPress(wrap({ lngLat: [1, 2], point: [3, 4], features: [{ type: 'Feature' }] }))
  map.props.onLongPress(wrap({ lngLat: [5, 6], point: [7, 8] }))
  const region = {
    center: [1, 2],
    zoom: 3,
    bearing: 0,
    pitch: 0,
    bounds: [0, 0, 1, 1],
    animated: false,
    userInteraction: true,
  }
  map.props.onRegionDidChange(wrap(region))
  map.props.onDidFinishLoadingMap(wrap(null))
  assert.deepEqual(events, [
    // The map's own press carries no features on Web, so it carries none here.
    ['press', { lngLat: [1, 2], point: [3, 4] }],
    ['long', { lngLat: [5, 6], point: [7, 8] }],
    ['region', region],
    ['loaded'],
  ])

  // Unset callbacks stay unset, so the binding does not subscribe to them.
  assert.equal(map.props.onRegionIsChanging, undefined)

  // The ref's query takes the Web shapes and picks the binding's overload.
  assert.deepEqual(await ref.current.queryRenderedFeatures(), [{ id: 1 }])
  await ref.current.queryRenderedFeatures([5, 6], { layers: ['a'] })
  await ref.current.queryRenderedFeatures([
    [0, 0],
    [9, 9],
  ])
  assert.deepEqual(queries, [
    [undefined],
    [[5, 6], { layers: ['a'] }],
    [
      [
        [0, 0],
        [9, 9],
      ],
      undefined,
    ],
  ])
  assert.deepEqual(await ref.current.getCenter(), [1, 2])
})

// MapLibre's Android view stays under its loading colour until it has drawn
// three frames, and a still map may stop before that (#3215).
test('on Android a loaded map asks for frames until three are drawn, then stops', () => {
  const renderer = render(h(maps.Map, { mapStyle: {}, accessibilityLabel: 'Offices' }))
  const map = () => renderer.root.findByType('BindingMap')
  const layers = () => renderer.root.findAllByType('BindingLayer').map(({ props }) => props)
  assert.deepEqual(layers(), [], 'nothing is added before the map has loaded')
  assert.equal(map().props.onDidFinishRenderingFrameFully, undefined)

  act(() => map().props.onDidFinishLoadingMap())
  const ids = []
  for (const frame of [
    'onDidFinishRenderingFrameFully',
    'onDidFinishRenderingFrame',
    'onDidFinishRenderingFrameFully',
  ]) {
    const [layer, ...rest] = layers()
    assert.deepEqual(rest, [])
    assert.equal(layer.type, 'background')
    assert.deepEqual(layer.paint, { 'background-opacity': 0 })
    ids.push(layer.id)
    act(() => map().props[frame]())
  }
  assert.equal(new Set(ids).size, 3, 'each frame gets a new layer, which is what asks for the next')
  assert.deepEqual(layers(), [])
  assert.equal(map().props.onDidFinishRenderingFrameFully, undefined)

  // Loading again, as after a new style, does not start over.
  act(() => map().props.onDidFinishLoadingMap())
  assert.deepEqual(layers(), [])
})

test('iOS has no such cover, so a loaded map gets no layer', () => {
  reactNative.Platform.OS = 'ios'
  try {
    const renderer = render(h(maps.Map, { mapStyle: {}, accessibilityLabel: 'Offices' }))
    act(() => renderer.root.findByType('BindingMap').props.onDidFinishLoadingMap())
    assert.deepEqual(renderer.root.findAllByType('BindingLayer'), [])
  } finally {
    reactNative.Platform.OS = 'android'
  }
})

test('a className reaches the box around the map as style, ahead of the style prop', () => {
  const renderer = render(
    h(maps.Map, { accessibilityLabel: 'Map', className: 'flex-1', style: { height: 200 } }),
  )
  // The box holds the native map and the screen-reader list side by side.
  const box = renderer.root.findAllByType('View')[0]
  assert.ok(Array.isArray(box.props.style))
  assert.deepEqual(box.props.style.at(-1), { height: 200 })
  const map = renderer.root.findByType('BindingMap')
  assert.equal(map.props.className, undefined)
  assert.deepEqual(map.props.style, { flex: 1 })
})

test('labelled markers and features become a list a screen reader activates', async () => {
  const events = []
  const square = {
    type: 'Feature',
    id: 1,
    properties: { name: 'Square' },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-10, -10],
          [10, -10],
          [10, 10],
          [-10, 10],
          [-10, -10],
        ],
      ],
    },
  }
  const unnamed = { ...square, id: 2, properties: {} }
  const renderer = render(
    h(
      maps.Map,
      { accessibilityLabel: 'Shapes', accessibilityListLabel: 'Shapes and pins' },
      h(maps.GeoJSONSource, {
        id: 'shapes',
        data: { type: 'FeatureCollection', features: [square, unnamed] },
        featureLabel: (feature) => feature.properties.name,
        onPress: (e) => events.push(['source', e]),
      }),
      h(
        maps.Marker,
        {
          id: 'office',
          lngLat: [20, 20],
          accessibilityLabel: 'Office pin',
          onPress: (e) => events.push(['marker', e]),
        },
        h('Pin'),
      ),
      h(maps.Marker, { id: 'quiet', lngLat: [1, 1] }, h('Pin')),
    ),
  )
  const list = renderer.root.findAll((node) => node.props.role === 'list')[0]
  assert.equal(list.props.accessibilityLabel, 'Shapes and pins')
  // It draws nothing and takes no touches; the map under it keeps them.
  assert.equal(list.props.pointerEvents, 'none')
  const entries = list.findAll((node) => node.props.accessible === true && node.type === 'View')
  assert.deepEqual(
    entries.map((entry) => [entry.props.accessibilityLabel, entry.props.accessibilityRole]),
    [
      ['Square', 'button'],
      ['Office pin', 'button'],
    ],
  )
  // The binding does not get the label props it has no use for.
  assert.equal(renderer.root.findAllByType('BindingMarker')[0].props.accessibilityLabel, undefined)
  assert.equal(renderer.root.findByType('BindingGeoJSONSource').props.featureLabel, undefined)

  await act(async () => {
    entries[0].props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } })
    entries[1].props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } })
  })
  assert.deepEqual(events, [
    ['marker', { id: 'office', lngLat: [20, 20] }],
    // After the map projects the feature's middle, which it answers later.
    ['source', { lngLat: [0, 0], point: [10, 20], features: [square] }],
  ])
})

test('a source press reaches the app with its features', () => {
  const presses = []
  const renderer = render(
    h(maps.GeoJSONSource, {
      id: 'stations',
      data: { type: 'FeatureCollection', features: [] },
      hitbox: { top: 4 },
      onPress: (e) => presses.push(e),
    }),
  )
  const source = renderer.root.findByType('BindingGeoJSONSource')
  assert.equal(source.props.id, 'stations')
  assert.deepEqual(source.props.hitbox, { top: 4 })
  // MapLibre Native returns a feature once per tile; on an emulator one
  // polygon came back four times. The app gets it once, as on Web.
  const square = { type: 'Feature', properties: { name: 'Square' }, geometry: null }
  source.props.onPress(
    wrap({ lngLat: [1, 2], point: [3, 4], features: [{ id: 7 }, { id: 7 }, square, square] }),
  )
  assert.deepEqual(presses, [{ lngLat: [1, 2], point: [3, 4], features: [{ id: 7 }, square] }])
})

test('iOS names a separate non-interactive map image even without list entries', () => {
  reactNative.Platform.OS = 'ios'
  try {
    const renderer = render(h(maps.Map, { accessibilityLabel: 'Harbor' }))
    const image = renderer.root.findByProps({ accessibilityRole: 'image' })
    assert.equal(image.props.accessibilityLabel, 'Harbor')
    assert.equal(image.props.pointerEvents, 'none')
    assert.equal(image.props.accessible, true)
    assert.equal(renderer.root.findByType('BindingMap').props.accessible, undefined)
  } finally {
    reactNative.Platform.OS = 'android'
  }
})

test('the iOS annotation takes the pin name before the list label', () => {
  reactNative.Platform.OS = 'ios'
  try {
    for (const [props, title] of [
      [{ accessibilityLabel: 'Office pin' }, 'Office pin'],
      [{ 'aria-label': 'Office entrance', accessibilityLabel: 'Office pin' }, 'Office entrance'],
      [{}, 'Office'],
    ]) {
      const renderer = render(
        h(maps.Marker, { lngLat: [1, 2], accessibilityLabel: 'Office' }, h('Pin', props)),
      )
      const pin = renderer.root.findByType('BindingViewAnnotation')
      assert.equal(pin.props.title, title)
      assert.equal(pin.props.accessibilityElementsHidden, true)
      assert.deepEqual(pin.props.lngLat, [1, 2])
    }
  } finally {
    reactNative.Platform.OS = 'android'
  }
})

test('a marker press reaches the app as { id, lngLat }', () => {
  const presses = []
  const renderer = render(
    h(
      maps.Marker,
      { id: 'office', lngLat: [139.7, 35.6], onPress: (e) => presses.push(e) },
      h('Pin'),
    ),
  )
  const marker = renderer.root.findByType('BindingMarker')
  assert.deepEqual(marker.props.lngLat, [139.7, 35.6])
  let stopped = false
  marker.props.onPress({
    ...wrap({ id: 'office', lngLat: [139.7, 35.6], point: [1, 1] }),
    stopPropagation: () => {
      stopped = true
    },
  })
  assert.equal(stopped, true)
  assert.deepEqual(presses, [{ id: 'office', lngLat: [139.7, 35.6] }])
})

test('a marker with only a child handler still stops the binding press', () => {
  const renderer = render(h(maps.Marker, { lngLat: [1, 2] }, h('Pin')))
  let stopped = false
  renderer.root.findByType('BindingMarker').props.onPress({
    ...wrap({ id: 'pin', lngLat: [1, 2] }),
    stopPropagation: () => {
      stopped = true
    },
  })
  assert.equal(stopped, true)
})

test('an icon given as { source } reaches the binding as an image source', () => {
  const missing = []
  const renderer = render(
    h(maps.Images, {
      images: {
        pin: 'https://example.test/pin.png',
        dot: { source: 'https://example.test/dot.png', sdf: true },
      },
      onImageMissing: (e) => missing.push(e),
    }),
  )
  const images = renderer.root.findByType('BindingImages')
  assert.deepEqual(images.props.images, {
    pin: 'https://example.test/pin.png',
    dot: { source: { uri: 'https://example.test/dot.png' }, sdf: true },
  })
  images.props.onImageMissing(wrap({ image: 'gone' }))
  assert.deepEqual(missing, [{ image: 'gone' }])
})

test('a layer with style Native does not draw warns once in development, naming the engine', (t) => {
  const warnings = []
  t.mock.method(console, 'warn', (message) => warnings.push(message))
  const layer = {
    id: 'labels',
    type: 'symbol',
    layout: { 'text-field': ['get', 'name'], 'text-overlap': 'always' },
  }
  const renderer = render(h(maps.Layer, layer))
  assert.equal(renderer.root.findByType('BindingLayer').props.id, 'labels')
  render(h(maps.Layer, layer))
  assert.equal(warnings.length, 1)
  assert.match(
    warnings[0],
    /^@hozo\/maps: Layer "labels": `text-overlap` draws on Web but not on MapLibre Native Android \d+\.\d+\.\d+ \(https:\/\/github\.com\/maplibre\/maplibre-native\/issues\/251\)/,
  )
})

test('in a production build the layer check stays quiet', (t) => {
  const warnings = []
  t.mock.method(console, 'warn', (message) => warnings.push(message))
  globalThis.__DEV__ = false
  t.after(() => {
    delete globalThis.__DEV__
  })
  render(h(maps.Layer, { id: 'quiet', type: 'line', paint: { 'line-layer-opacity': 0.5 } }))
  assert.deepEqual(warnings, [])
})

test('Web loads maplibre-gl and never the binding; Native loads the binding and never maplibre-gl', async () => {
  for (const native of [false, true]) {
    const result = await build({
      entryPoints: [path.join(root, native ? 'src/index.native.ts' : 'src/index.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: native ? 'node' : 'browser',
      metafile: true,
      external: [
        'maplibre-gl',
        '@maplibre/maplibre-react-native',
        'react-native',
        'react',
        'react-dom',
        'react/jsx-runtime',
      ],
    })
    const imports = Object.values(result.metafile.outputs).flatMap((output) =>
      output.imports.map((entry) => entry.path),
    )
    if (native) {
      assert.ok(imports.includes('@maplibre/maplibre-react-native'))
      assert.ok(!imports.includes('maplibre-gl'))
    } else {
      assert.ok(imports.includes('maplibre-gl'))
      assert.ok(!imports.some((entry) => /maplibre-react-native|^react-native$/.test(entry)))
    }
  }
})

test('request transforms reach the binding as rules, and leave with the map', () => {
  transformCalls.length = 0
  const rules = [
    { type: 'url', match: /tiles/, find: 'http://', replace: 'https://' },
    { type: 'searchParam', name: 'key', value: 'abc' },
    { type: 'header', match: 'tiles', name: 'Authorization', value: 'Bearer t' },
  ]
  const renderer = render(h(maps.Map, { accessibilityLabel: 'Map', requestTransforms: rules }))
  // The binding is not handed the prop; it takes rules through its manager.
  assert.equal(renderer.root.findByType('BindingMap').props.requestTransforms, undefined)
  const added = transformCalls.map(([method, options]) => [
    method,
    { ...options, id: typeof options.id },
  ])
  assert.deepEqual(added, [
    // A RegExp reaches the binding as its source, as the binding wants.
    ['addUrlTransform', { id: 'string', match: 'tiles', find: 'http://', replace: 'https://' }],
    ['addUrlSearchParam', { id: 'string', match: undefined, name: 'key', value: 'abc' }],
    ['addHeader', { id: 'string', match: 'tiles', name: 'Authorization', value: 'Bearer t' }],
  ])
  const ids = transformCalls.map(([, options]) => options.id)
  assert.equal(new Set(ids).size, 3)

  // Re-rendering with the same rules changes nothing.
  act(() =>
    renderer.update(h(maps.Map, { accessibilityLabel: 'Map', requestTransforms: [...rules] })),
  )
  assert.equal(transformCalls.length, 3)

  act(() => renderer.unmount())
  assert.deepEqual(transformCalls.slice(3), [
    ['removeUrlTransform', ids[0]],
    ['removeUrlSearchParam', ids[1]],
    ['removeHeader', ids[2]],
  ])
})

test('a rule the binding would refuse is refused when the map renders', () => {
  assert.throws(
    () =>
      render(
        h(maps.Map, {
          accessibilityLabel: 'Map',
          requestTransforms: [{ type: 'header', match: /tiles/i, name: 'a', value: 'b' }],
        }),
      ),
    /has flags/,
  )
})

test('UserLocation draws the binding dot and reports positions in the Web shape', () => {
  const updates = []
  currentPosition = {
    coords: { longitude: 139.7, latitude: 35.6, accuracy: 12, heading: null },
    timestamp: 1000,
  }
  const pressed = []
  const renderer = render(
    h(
      maps.Map,
      { accessibilityLabel: 'Map' },
      h(maps.UserLocation, {
        accuracy: true,
        minDisplacement: 5,
        accessibilityLabel: 'Your location',
        onUpdate: (position) => updates.push(position),
        onPress: () => pressed.push('pressed'),
      }),
    ),
  )
  const dot = renderer.root.findByType('BindingUserLocation')
  assert.equal(dot.props.accuracy, true)
  assert.equal(dot.props.heading, false)
  assert.equal(dot.props.minDisplacement, 5)
  assert.deepEqual(updates, [
    { lngLat: [139.7, 35.6], accuracy: 12, heading: undefined, timestamp: 1000 },
  ])
  // The position is in the screen-reader list, and activating it is a press.
  const entry = renderer.root.find(
    (node) => node.type === 'View' && node.props.accessibilityLabel === 'Your location',
  )
  act(() => entry.props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }))
  assert.deepEqual(pressed, ['pressed'])
  currentPosition = undefined
})

test('Popup draws its content over the map at the projected point, and follows the camera', async () => {
  const original = mapRef.project
  let point = [10, 20]
  let projections = 0
  mapRef.project = async () => {
    projections += 1
    return point
  }
  try {
    const view = (popup) =>
      h(
        maps.Map,
        { accessibilityLabel: 'Stations' },
        popup ? h(maps.Popup, { lngLat: [1, 2], offset: [0, -4] }, h('Details')) : null,
      )
    const renderer = render(view(false))
    // Without a popup the map leaves the camera events unsubscribed.
    assert.equal(renderer.root.findByType('BindingMap').props.onRegionIsChanging, undefined)

    act(() => renderer.update(view(true)))
    await act(async () => {})
    const map = renderer.root.findByType('BindingMap')
    // Beside the binding's map, not inside it, where it would be map content.
    assert.equal(map.findAllByType('Details').length, 0)
    const frame = renderer.root.findByType('Details').parent
    act(() => frame.props.onLayout({ nativeEvent: { layout: { width: 100, height: 40 } } }))
    await act(async () => {})
    // On Android the binding's projection throws before the map has loaded.
    assert.equal(projections, 0, 'nothing is projected before the map loads')
    assert.equal(frame.props.style.opacity, 0, 'hidden until it has a point')

    act(() => map.props.onDidFinishLoadingMap(wrap(null)))
    await act(async () => {})
    act(() => frame.props.onLayout({ nativeEvent: { layout: { width: 100, height: 40 } } }))
    // Anchored at the bottom middle by default, then moved by the offset.
    assert.deepEqual(frame.props.style, { position: 'absolute', left: -40, top: -24, opacity: 1 })

    point = [30, 60]
    act(() => map.props.onRegionIsChanging(wrap({ center: [0, 0], zoom: 3 })))
    await act(async () => {})
    assert.deepEqual(frame.props.style, { position: 'absolute', left: -20, top: 16, opacity: 1 })

    // A resize projects at once and again a frame later, when the native
    // map has taken its new size.
    const frames = []
    globalThis.requestAnimationFrame = (callback) => frames.push(callback)
    const box = renderer.root.find(
      (node) =>
        node.type === 'View' && node.props.onLayout && node.findAllByType('BindingMap').length,
    )
    projections = 0
    act(() => box.props.onLayout({ nativeEvent: { layout: { width: 300, height: 200 } } }))
    await act(async () => {})
    assert.equal(projections, 1)
    point = [50, 90]
    act(() => frames.shift()())
    await act(async () => {})
    assert.equal(projections, 2)
    assert.deepEqual(frame.props.style, { position: 'absolute', left: 0, top: 46, opacity: 1 })
    delete globalThis.requestAnimationFrame

    act(() => renderer.update(view(false)))
    assert.equal(renderer.root.findAllByType('Details').length, 0)
    assert.equal(renderer.root.findByType('BindingMap').props.onRegionIsChanging, undefined)
  } finally {
    mapRef.project = original
  }
})

test('Popup keeps following when every projection is answered after the next camera event', async () => {
  const original = mapRef.project
  const asked = []
  mapRef.project = (lngLat) =>
    new Promise((resolve, reject) => asked.push({ lngLat, resolve, reject }))
  try {
    const view = (lngLat) =>
      h(
        maps.Map,
        { accessibilityLabel: 'Stations' },
        h(maps.Popup, { lngLat, anchor: 'top-left' }, h('Details')),
      )
    const renderer = render(view([1, 2]))
    const map = renderer.root.findByType('BindingMap')
    const frame = renderer.root.findByType('Details').parent
    const at = () => [frame.props.style.left, frame.props.style.top]
    const move = () => act(() => map.props.onRegionIsChanging(wrap({ center: [0, 0], zoom: 3 })))
    const answer = (index, point) => act(async () => asked[index].resolve(point))
    act(() => frame.props.onLayout({ nativeEvent: { layout: { width: 100, height: 40 } } }))
    act(() => map.props.onDidFinishLoadingMap(wrap(null)))

    // Two events behind throughout, and never caught up while moving.
    move()
    move()
    await answer(0, [10, 10])
    assert.deepEqual(at(), [10, 10])
    move()
    await answer(1, [20, 20])
    assert.deepEqual(at(), [20, 20])

    // Answers out of order never take it back, and a failed one is skipped.
    move()
    await answer(3, [40, 40])
    await answer(2, [30, 30])
    assert.deepEqual(at(), [40, 40])
    move()
    await act(async () => asked[5].reject(new Error('gone')))
    await answer(4, [50, 50])
    assert.deepEqual(at(), [50, 50])

    // An answer for the place it has left is not one for the new place.
    move()
    act(() => renderer.update(view([3, 4])))
    assert.deepEqual(asked[7].lngLat, [3, 4])
    await answer(6, [60, 60])
    assert.deepEqual(at(), [50, 50])
    await answer(7, [70, 70])
    assert.deepEqual(at(), [70, 70])
    assert.equal(asked.length, 8)
  } finally {
    mapRef.project = original
  }
})

test('a Popup outside a Map says where it belongs', (t) => {
  t.mock.method(console, 'error', () => {})
  assert.throws(() => render(h(maps.Popup, { lngLat: [0, 0] }, h('Details'))), /inside a Map/)
})
