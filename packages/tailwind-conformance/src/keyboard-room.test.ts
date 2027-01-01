/** A `Modal`'s panel makes room for the keyboard (#2957). Places on a screen are measured on devices. */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const native = require('react-native')
// biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
type Any = any

const {
  HozoBottomSheet,
  HozoCommandPalette,
  HozoDialog,
  HozoDrawer,
  HozoMenu,
} = require('../../patterns/src/index.native.ts')
const { keyboardTop } = require('../../patterns/src/keyboard-room.native.ts')

const width = native.Dimensions.get('window').width
const frame = { width, height: 300, screenX: 0, screenY: 500 }
const shown = native.Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow'
const flat = (node: Any) => native.StyleSheet.flatten(node.props.style) ?? {}

function open(component: Any, props: object = {}) {
  let tree: Any
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(component, { open: true, accessibilityLabel: 'Panel', ...props }),
    )
  })
  const hosts = () => tree.root.findAll((node: Any) => typeof node.type === 'string')
  const root = () => hosts().find((node: Any) => node.type !== 'Modal')
  const panel = () => hosts().find((node: Any) => node.props.accessibilityLabel === 'Panel')
  renderer.act(() => root().props.onLayout({ nativeEvent: { layout: { width, height: 800 } } }))
  return {
    root,
    panel,
    raise: () => renderer.act(() => native.Keyboard.emitForTest(shown, frame)),
    lower: () => renderer.act(() => native.Keyboard.emitForTest('keyboardDidHide')),
    resize: (height: number) =>
      renderer.act(() => root().props.onLayout({ nativeEvent: { layout: { width, height } } })),
    close: () => renderer.act(() => tree.unmount()),
  }
}

for (const [name, component, props] of [
  ['BottomSheet', HozoBottomSheet, {}],
  ['Drawer', HozoDrawer, {}],
  ['Dialog', HozoDialog, {}],
  ['CommandPalette', HozoCommandPalette, { commands: [] }],
  ['Dialog with a scrim', HozoDialog, { scrimStyle: { backgroundColor: 'black' } }],
] as const) {
  test(`${name}: the root gives up what the keyboard covers, and takes it back`, () => {
    const at = open(component, props)
    const before = flat(at.root()).paddingBottom ?? 0
    at.raise()
    assert.equal(flat(at.root()).paddingBottom, 300)
    // Where Android resizes the window, the root is already that much shorter.
    at.resize(500)
    assert.equal(flat(at.root()).paddingBottom ?? 0, 0)
    at.resize(800)
    at.lower()
    assert.equal(flat(at.root()).paddingBottom ?? 0, before)
    at.close()
  })
}

test('a sheet is no taller than what is left, nor than it asked to be', () => {
  const at = open(HozoBottomSheet, { sheetStyle: { maxHeight: 680 } })
  assert.equal(flat(at.panel()).maxHeight, 680)
  at.raise()
  assert.equal(flat(at.panel()).maxHeight, 500)
  at.close()
  const short = open(HozoBottomSheet, { sheetStyle: { maxHeight: 200 } })
  short.raise()
  assert.equal(flat(short.panel()).maxHeight, 200)
  short.close()
})

test('a Dialog whose classes scroll on the Web scrolls here', () => {
  const scrolls = open(HozoDialog, { className: 'max-h-60 overflow-y-auto' })
  assert.equal(scrolls.panel().type, 'ScrollView')
  scrolls.close()
  const plain = open(HozoDialog, { className: 'max-h-60 overflow-hidden' })
  assert.equal(plain.panel().type, 'View')
  plain.close()
})

test('a CommandPalette gives way to the keyboard, and its list scrolls', () => {
  const at = open(HozoCommandPalette, { commands: [{ id: 'a', label: 'A', onSelect() {} }] })
  assert.equal(flat(at.panel()).flexShrink, 1)
  const [list] = at.panel().findAll((node: Any) => node.type === 'ScrollView')
  assert.equal(native.StyleSheet.flatten(list.props.style).flexShrink, 1)
  at.close()
})

test('a menu taller than the screen scrolls, and leaves something to press beside it', () => {
  let tree: Any
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(HozoMenu, {
        trigger: 'Actions',
        defaultOpen: true,
        items: [{ label: 'Rename' }],
        accessibilityLabel: 'Panel',
      }),
    )
  })
  const [menu] = tree.root.findAll(
    (node: Any) => node.type === 'ScrollView' && node.props.accessibilityRole === 'menu',
  )
  assert.equal(native.StyleSheet.flatten(menu.props.style).flexShrink, 1)
  const [modal] = tree.root.findAll((node: Any) => node.type === 'Modal')
  const scrim = modal.findAll((node: Any) => node.type === 'Pressable')[0]
  assert.ok(native.StyleSheet.flatten(scrim.props.style).minHeight >= 48)
  renderer.act(() => tree.unmount())
})

test('a hidden or floating keyboard takes no room', () => {
  assert.equal(keyboardTop(frame, width), 500)
  assert.equal(keyboardTop({ ...frame, width: width - 0.001 }, width), 500)
  assert.equal(keyboardTop(undefined, width), null)
  assert.equal(keyboardTop({ ...frame, height: 0 }, width), null)
  assert.equal(keyboardTop({ ...frame, screenY: 0 }, width), null)
  assert.equal(keyboardTop({ ...frame, width: width / 2 }, width), null)
})
