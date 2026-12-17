// The Web components against real maplibre-gl in headless Chrome. The style
// is inline and draws no tiles or text, so nothing is fetched from the
// network and the run does not depend on a tile server.

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(path.join(root, 'package.json'))
const maplibreDist = path.join(path.dirname(require.resolve('maplibre-gl/package.json')), 'dist')
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((candidate) => candidate && existsSync(candidate))

/**
 * Waits in the page for `read`, which may be async, to give a truthy value,
 * and returns it. `page.waitForFunction` cannot: it takes the promise itself
 * for the answer, so it returns at the first poll whatever the map has drawn.
 */
async function waitForResult(page, what, read, arg) {
  const deadline = Date.now() + 30000
  for (;;) {
    const value = await page.evaluate(read, arg)
    if (value) return value
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

const fixture = `
  import React, { createRef, useState } from 'react'
  import { createRoot } from 'react-dom/client'
  import { Camera, GeoJSONSource, Layer, Map, Marker, Popup, RasterSource, UserLocation } from './src/index.ts'

  const square = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature', id: 1, properties: { name: 'Square' },
      geometry: { type: 'Polygon', coordinates: [[[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]]] },
    }],
  }
  const style = (color) => ({
    version: 8, sources: {},
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': color } }],
  })

  window.events = { loaded: 0, mapPress: [], sourcePress: [], markerPress: [], popupPress: 0, regionDid: [], location: [] }
  window.mapRef = createRef()
  window.cameraRef = createRef()

  function App() {
    const [data, setData] = useState(square)
    const [color, setColor] = useState('#ffffff')
    const [fill, setFill] = useState('#ff0000')
    const [center, setCenter] = useState([0, 0])
    const [mounted, setMounted] = useState(true)
    Object.assign(window, { setData, setColor, setFill, setCenter, setMounted })
    if (!mounted) return null
    return (
      <div style={{ width: 400, height: 300 }}>
        <Map
          ref={window.mapRef}
          mapStyle={style(color)}
          accessibilityLabel="A red square on white"
          accessibilityListLabel="Shapes and pins"
          requestTransforms={[
            { type: 'url', match: '/raw/', find: '/raw/', replace: '/tiles/' },
            { type: 'searchParam', match: '/tiles/', name: 'key', value: 'abc' },
            { type: 'header', match: '/tiles/', name: 'X-Hozo-Test', value: 'yes' },
          ]}
          attribution={location.search === '?no-attribution' ? false : undefined}
          onDidFinishLoadingMap={() => window.events.loaded++}
          onPress={(e) => window.events.mapPress.push(e)}
          onRegionDidChange={(e) => window.events.regionDid.push(e)}
        >
          <Camera ref={window.cameraRef} center={center} zoom={2} />
          <RasterSource id="raster" tiles={[location.origin + '/raw/{z}/{x}/{y}.png']} tileSize={256}
            attribution='<a href="/tile-credit">Fixture tile credit</a>'>
            <Layer id="raster-layer" type="raster" paint={{ 'raster-opacity': 0.01 }} />
          </RasterSource>
          <GeoJSONSource
            id="shapes"
            data={data}
            featureLabel={(feature) => feature.properties.name}
            onPress={(e) => window.events.sourcePress.push(e)}
          >
            <Layer id="shape-fill" type="fill" paint={{ 'fill-color': fill }} />
          </GeoJSONSource>
          <Marker id="pin" lngLat={[0, 0]} anchor="bottom" accessibilityLabel="Office pin" onPress={(e) => window.events.markerPress.push(e)}>
            <button type="button" aria-label="Pin at the origin" style={{ width: 20, height: 20 }} />
          </Marker>
          <Popup lngLat={[-20, 10]}>
            <button type="button" onClick={() => window.events.popupPress++} style={{ width: 80, height: 30 }}>Open station</button>
          </Popup>
          <UserLocation accuracy onUpdate={(position) => window.events.location.push(position)} />
        </Map>
      </div>
    )
  }
  createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)
`

const html = `<!doctype html>
<link rel="stylesheet" href="/maplibre/maplibre-gl.css">
<script type="importmap">{"imports":{"maplibre-gl":"/maplibre/maplibre-gl.mjs"}}</script>
<div id="root"></div>
<script type="module" src="/app.js"></script>`

test('Map, Camera, GeoJSONSource, Layer and Marker drive real maplibre-gl', async (t) => {
  if (!executablePath) {
    if (process.env.CI) throw new Error('The map browser test needs Chrome; set CHROME_PATH')
    t.skip('Chrome not installed')
    return
  }
  const bundle = await build({
    stdin: { contents: fixture, resolveDir: root, sourcefile: 'map-fixture.tsx', loader: 'tsx' },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    external: ['maplibre-gl'],
    jsx: 'automatic',
    write: false,
    metafile: true,
  })
  assert.equal(
    Object.keys(bundle.metafile.inputs).some((file) => /react-native/.test(file)),
    false,
    'the Web entry must not pull in React Native or the Native binding',
  )
  const app = bundle.outputFiles[0].text
  // A 1×1 PNG, for any tile the map asks for once its URL is rewritten.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  )
  const tileRequests = []
  const rawRequests = []
  const server = createServer((request, response) => {
    const url = request.url.split('?')[0]
    if (url === '/favicon.ico') {
      response.writeHead(204).end()
    } else if (url === '/') {
      response.writeHead(200, { 'content-type': 'text/html' }).end(html)
    } else if (url.startsWith('/tiles/')) {
      tileRequests.push({ url: request.url, header: request.headers['x-hozo-test'] })
      response.writeHead(200, { 'content-type': 'image/png' }).end(png)
    } else if (url.startsWith('/raw/')) {
      rawRequests.push(request.url)
      response.writeHead(404).end()
    } else if (url === '/app.js') {
      response.writeHead(200, { 'content-type': 'text/javascript' }).end(app)
    } else if (url.startsWith('/maplibre/') && !url.includes('..')) {
      const file = path.join(maplibreDist, url.slice('/maplibre/'.length))
      if (!existsSync(file)) return response.writeHead(404).end()
      const type = file.endsWith('.css') ? 'text/css' : 'text/javascript'
      response.writeHead(200, { 'content-type': type }).end(readFileSync(file))
    } else {
      response.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const browser = await chromium.launch({
    executablePath,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
  t.after(async () => {
    await browser.close()
    server.close()
  })
  // The browser reports a fixed position, with permission already granted:
  // asking is the app's, not UserLocation's.
  const context = await browser.newContext({
    viewport: { width: 600, height: 400 },
    geolocation: { longitude: 20, latitude: 10, accuracy: 500 },
    permissions: ['geolocation'],
  })
  const page = await context.newPage()
  // Whether the map's box said it was busy before its content arrived. It is
  // inserted with the attribute already set, so watch insertions as well.
  await page.addInitScript(() => {
    window.busySeen = false
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of [record.target, ...record.addedNodes])
          if (
            node.querySelector?.('[aria-busy="true"]') ||
            node.getAttribute?.('aria-busy') === 'true'
          )
            window.busySeen = true
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-busy'],
    })
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForFunction(() => window.events.loaded > 0, null, { timeout: 30000 })

  // Tile URLs reach the server only as the request rules rewrite them, with
  // the query parameter and the header the rules add.
  const deadline = Date.now() + 30000
  while (tileRequests.length === 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  assert.ok(tileRequests.length > 0, 'no tile was requested at the rewritten URL')
  assert.deepEqual(rawRequests, [])
  for (const { url, header } of tileRequests) {
    assert.match(url, /^\/tiles\/\d+\/\d+\/\d+\.png\?key=abc$/)
    assert.equal(header, 'yes')
  }
  await page.getByRole('link', { name: 'Fixture tile credit', includeHidden: true }).waitFor({
    state: 'attached',
  })

  // Busy while the style loaded, and not once it had.
  assert.equal(await page.evaluate(() => window.busySeen), true)
  assert.equal(await page.locator('[aria-busy]').count(), 0)

  // The label a screen reader gets is the app's, not maplibre-gl's "Map".
  assert.equal(await page.getAttribute('canvas', 'aria-label'), 'A red square on white')

  // The source and its layer were added, in that order, once. `load` fires
  // before the children's effects add them and before their tiles are drawn,
  // so wait for the feature to be drawn (#2627 failed once on CI without it).
  // Tiles can change between the wait and a second query (#2748). Assert
  // the actual nonempty sample and also wait for the tile under the click.
  const canvas = await page.locator('canvas').boundingBox()
  const point = [canvas.width / 2, canvas.height / 2 + 30]
  const drawn = await waitForResult(
    page,
    'the square to be drawn',
    async (at) => {
      const map = window.mapRef.current
      const options = { layers: ['shape-fill'] }
      const [all, hit] = await Promise.all([
        map.queryRenderedFeatures(undefined, options),
        map.queryRenderedFeatures(at, options),
      ])
      return all.length && hit.length && all.map((feature) => feature.properties.name)
    },
    point,
  )
  assert.deepEqual(drawn, ['Square'])

  // A press on the square reaches the source with the feature, and the map.
  const middle = { x: canvas.x + point[0], y: canvas.y + point[1] }
  await page.mouse.click(middle.x, middle.y)
  await page.waitForFunction(() => window.events.sourcePress.length > 0)
  const sourcePress = await page.evaluate(() => window.events.sourcePress[0])
  assert.deepEqual(
    sourcePress.features.map((f) => f.properties.name),
    ['Square'],
  )
  assert.equal(await page.evaluate(() => window.events.mapPress.length), 1)

  // The marker is real DOM: a named button a screen reader and keyboard reach.
  const pin = page.getByRole('button', { name: 'Pin at the origin' })
  await pin.click()
  await page.waitForFunction(() => window.events.markerPress.length > 0)
  assert.deepEqual(await page.evaluate(() => window.events.markerPress[0]), {
    id: 'pin',
    lngLat: [0, 0],
  })
  // ...and it is the marker's press, not also the map's under it.
  assert.equal(await page.evaluate(() => window.events.mapPress.length), 1)

  // The screen-reader list (RFC 022 §5): one entry per labelled feature and
  // marker, in the order they registered, out of sight until it has focus.
  const list = page.getByRole('list', { name: 'Shapes and pins' })
  assert.deepEqual(await list.getByRole('button').allTextContents(), ['Square', 'Office pin'])
  assert.ok((await list.boundingBox()).width <= 1, 'the list is off screen until focused')
  const square = list.getByRole('button', { name: 'Square' })
  await square.focus()
  assert.ok((await list.boundingBox()).width > 1, 'a focused list is shown')
  // WCAG 2.5.8: the list can be clicked while it is shown.
  for (const entry of await list.getByRole('button').all()) {
    const { width, height } = await entry.boundingBox()
    assert.ok(width >= 24 && height >= 24, `an entry is ${width}x${height}`)
  }
  // Activating a feature's entry is a press on that feature.
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.events.sourcePress.length > 1)
  const listed = await page.evaluate(() => window.events.sourcePress[1])
  assert.deepEqual(
    listed.features.map((f) => f.properties.name),
    ['Square'],
  )
  assert.deepEqual(listed.lngLat, [0, 0])
  assert.ok(listed.point.every(Number.isFinite), `point ${listed.point}`)
  // Activating a marker's entry is a press on the marker.
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.events.markerPress.length > 1)
  assert.deepEqual(await page.evaluate(() => window.events.markerPress[1]), {
    id: 'pin',
    lngLat: [0, 0],
  })
  // Neither reaches the map as a press of its own.
  assert.equal(await page.evaluate(() => window.events.mapPress.length), 1)

  // A Popup puts the bottom middle of the app's content at its point, and a
  // press inside it is the content's, not the map's.
  const opener = page.getByRole('button', { name: 'Open station' })
  const placed = await page.locator('.hozo-popup').boundingBox()
  const [px, py] = await page.evaluate(() => window.mapRef.current.project([-20, 10]))
  assert.ok(Math.abs(placed.x + placed.width / 2 - (canvas.x + px)) <= 1, `x ${placed.x} for ${px}`)
  assert.ok(Math.abs(placed.y + placed.height - (canvas.y + py)) <= 1, `y ${placed.y} for ${py}`)
  await opener.click()
  assert.equal(await page.evaluate(() => window.events.popupPress), 1)
  assert.equal(await page.evaluate(() => window.events.mapPress.length), 1)

  // UserLocation reports the browser's position and draws a dot there,
  // with the accuracy circle under it.
  await page.waitForFunction(() => window.events.location.length > 0)
  const located = await page.evaluate(() => window.events.location[0])
  assert.deepEqual(located.lngLat, [20, 10])
  assert.equal(located.accuracy, 500)
  // One query per layer: the dot and the accuracy circle draw the same
  // feature, and a query gives each feature once.
  for (const layer of ['hozo-user-location-dot', 'hozo-user-location-accuracy'])
    await waitForResult(
      page,
      `${layer} to be drawn`,
      (id) =>
        window.mapRef.current
          .queryRenderedFeatures(undefined, { layers: [id] })
          .then((fs) => fs.length === 1),
      layer,
    )

  // A paint change applies in place, without an error.
  await page.evaluate(() => window.setFill('#0000ff'))

  // New data goes through setData.
  await page.evaluate(() => {
    window.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 2,
          properties: { name: 'Moved' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-5, -5],
                [5, -5],
                [5, 5],
                [-5, 5],
                [-5, -5],
              ],
            ],
          },
        },
      ],
    })
  })
  await waitForResult(page, 'the new data to be drawn', () =>
    window.mapRef.current
      .queryRenderedFeatures(undefined, { layers: ['shape-fill'] })
      .then((fs) => fs.some((f) => f.properties.name === 'Moved')),
  )

  // The camera follows its props, and reports the move as the app's.
  const before = await page.evaluate(() => window.events.regionDid.length)
  await page.evaluate(() => window.setCenter([20, 10]))
  await page.waitForFunction((n) => window.events.regionDid.length > n, before)
  const center = await page.evaluate(() => window.mapRef.current.getCenter())
  assert.ok(Math.abs(center[0] - 20) < 1e-6 && Math.abs(center[1] - 10) < 1e-6, `center ${center}`)
  const last = await page.evaluate(() => window.events.regionDid.at(-1))
  assert.equal(last.userInteraction, false)

  // A new style drops every source and layer; the components add theirs back.
  await page.evaluate(() => window.setColor('#eeeeee'))
  await waitForResult(page, 'the layers to come back', () => {
    const ref = window.mapRef.current
    return ref
      .queryRenderedFeatures(undefined, { layers: ['shape-fill'] })
      .then((fs) => fs.length > 0)
      .catch(() => false)
  })

  // Unmounting removes the map without errors.
  await page.evaluate(() => window.setMounted(false))
  await page.waitForFunction(() => !document.querySelector('canvas'))

  // Explicit opt-out still works; omitting the option must not opt out.
  await page.goto(new URL('?no-attribution', page.url()).href)
  await page.waitForFunction(() => window.events.loaded > 0)
  assert.equal(await page.locator('.maplibregl-ctrl-attrib').count(), 0)

  assert.deepEqual(errors, [])
})
