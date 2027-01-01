// Where a Native Combobox's list is drawn: over the page under a PortalProvider,
// in the flow otherwise. Measures are given here; the platform's are the
// showcase's to check (`examples/native-showcase/scripts/combobox-list.mjs`).
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mock, test } from 'node:test'
import { placeList } from '../../patterns/src/combobox-place.ts'
// Before the components: it points their `react-native` at the stub.
import './native-render.ts'

const { HozoCombobox } = await import('../../patterns/src/combobox.native.tsx')
const { HozoDialog } = await import('../../patterns/src/dialog.native.tsx')
const { PortalProvider } = await import('@hozo/behaviors/native')
const require = createRequire(import.meta.url)
const React = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')
const h = React.createElement
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const layer = { x: 0, y: 0, width: 400, height: 800 }
const field = { x: 20, y: 100, width: 300, height: 40 }
const place = (more = {}) =>
  placeList({ field, layer, floor: null, height: 200, above: false, ...more })

test('the list goes under its field, as wide as it', () => {
  assert.deepEqual(place(), {
    left: 20,
    width: 300,
    top: 144,
    maxHeight: 648,
    above: false,
    hidden: false,
  })
})

test('it is placed in its layer, which need not start at the window’s edge', () => {
  const at = place({ layer: { x: 10, y: 50, width: 380, height: 700 } })
  assert.equal(at.left, 10)
  assert.equal(at.top, 94)
})

test('a keyboard that takes the room sends it above, from the field up', () => {
  const low = { ...field, y: 400 }
  const at = place({ field: low, floor: 500 })
  assert.equal(at.above, true)
  assert.equal(at.top, undefined)
  assert.equal(at.bottom, 404)
  assert.equal(at.maxHeight, 388)
  // Drawn as tall as its room allows, it is a list that did not fit.
  assert.equal(place({ field: low, floor: 500, height: 48 }).above, true)
})

test('with less room above it stays, and scrolls in what is left', () => {
  const at = place({ floor: 250 })
  assert.equal(at.above, false)
  assert.equal(at.maxHeight, 98)
})

test('filtered to one row above its field, it does not jump back under it', () => {
  const low = { ...field, y: 400 }
  assert.equal(place({ field: low, floor: 500, height: 40, above: true }).above, true)
  assert.equal(place({ field: low, height: 40, above: true }).above, true)
  assert.equal(place({ above: true }).above, false, 'there is more room under it now')
})

test('a field out of sight takes its list with it', () => {
  assert.equal(place({ field: { ...field, y: -40 } }).hidden, true)
  assert.equal(place({ field: { ...field, y: 600 }, floor: 500 }).hidden, true)
})

const options = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
]

async function setup(t, wrap, { reader = false } = {}) {
  const frames = new Map()
  let id = 0
  const before = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]
  globalThis.requestAnimationFrame = (run) => {
    frames.set(++id, run)
    return id
  }
  globalThis.cancelAnimationFrame = (at) => frames.delete(at)
  const readerWas = stub.AccessibilityInfo.isScreenReaderEnabled
  stub.AccessibilityInfo.isScreenReaderEnabled = async () => reader
  const box = { ...field }
  const back = []
  mock.method(stub.BackHandler, 'addEventListener', (_name, run) => {
    back.push(run)
    return { remove: () => back.splice(back.indexOf(run), 1) }
  })
  let tree: ReturnType<typeof renderer.create>
  await renderer.act(async () => {
    tree = renderer.create(wrap(h(HozoCombobox, { options })), {
      createNodeMock: (node) => ({
        measureInWindow: (done) => {
          const at = node.type === 'TextInput' ? box : layer
          done(at.x, at.y, at.width, at.height)
        },
      }),
    })
  })
  t.after(async () => {
    await renderer.act(async () => tree.unmount())
    assert.equal(frames.size, 0, 'nothing is measured after it')
    ;[globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = before
    stub.AccessibilityInfo.isScreenReaderEnabled = readerWas
    mock.restoreAll()
  })
  const layers = () =>
    tree.root.findAll((node) => node.type === 'View' && node.props.collapsable === false)
  return {
    box,
    back,
    layers,
    input: () => tree.root.findByType('TextInput'),
    focus: () => renderer.act(() => tree.root.findByType('TextInput').props.onFocus()),
    rows: () =>
      tree.root.findAll(
        (node) => node.type === 'Pressable' && node.props.accessibilityRole === 'menuitem',
      ),
    /** The box that is placed, after the next frame. */
    panel: () => layers()[0].findAllByType('View')[1],
    frame: () =>
      renderer.act(() => {
        const due = [...frames.values()]
        frames.clear()
        for (const run of due) run()
      }),
  }
}

const inProvider = (child) => h(PortalProvider, null, child)

test('under a provider the open list is in its layer, and follows the field', async (t) => {
  const view = await setup(t, inProvider)
  view.focus()
  assert.equal(view.rows().length, 2)
  assert.equal(view.layers().length, 1)
  assert.equal(view.panel().props.style.opacity, 0, 'not shown before it has a place')
  renderer.act(() => view.panel().props.onLayout({ nativeEvent: { layout: { height: 80 } } }))
  view.frame()
  assert.equal(view.panel().props.style.top, 144)
  assert.equal(view.panel().props.style.opacity, 1)
  view.box.y = 60
  view.frame()
  assert.equal(view.panel().props.style.top, 104, 'the page has scrolled')
  renderer.act(() => view.rows()[1].props.onPress())
  assert.equal(view.input().props.value, 'Beta')
  assert.equal(view.layers().length, 0)
})

test('Android’s back button closes the floating list and nothing else', async (t) => {
  const view = await setup(t, inProvider)
  assert.equal(view.back.length, 0, 'a closed list leaves the button alone')
  view.focus()
  let taken: unknown
  renderer.act(() => {
    taken = view.back[0]()
  })
  assert.equal(taken, true)
  assert.equal(view.rows().length, 0)
  assert.equal(view.back.length, 0)
})

test('without a provider, or for a screen reader, the list stays under its field', async (t) => {
  for (const [wrap, reader] of [
    [(child) => child, false],
    [inProvider, true],
  ]) {
    await t.test(reader ? 'screen reader' : 'no provider', async (t) => {
      const view = await setup(t, wrap, { reader })
      view.focus()
      assert.equal(view.rows().length, 2)
      assert.equal(view.layers().length, 0)
    })
  }
})

test('in a Dialog it floats in the Dialog’s window, not behind it', async (t) => {
  const view = await setup(t, (child) => inProvider(h(HozoDialog, { open: true }, child)))
  view.focus()
  let at = view.layers()[0]
  while (at && at.type !== 'Modal') at = at.parent
  assert.ok(at, 'the layer is inside the Modal')
})
