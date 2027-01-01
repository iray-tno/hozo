/** `Combobox` with `multiple` on React Native (#3003): what a press and Backspace do. */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')
// biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
type Tree = any

const { HozoCombobox } = require('../../patterns/src/index.native.ts')

const options = [
  { value: 'a', label: 'Ada' },
  { value: 'b', label: 'Bo', disabled: true },
  { value: 'c', label: 'Cy' },
]

function combobox(props: Tree) {
  let tree: Tree
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(HozoCombobox, { options, multiple: true, defaultOpen: true, ...props }),
    )
  })
  const hosts = (role: string) =>
    tree.root.findAll(
      (node: Tree) => typeof node.type === 'string' && node.props.accessibilityRole === role,
    )
  const field = () => tree.root.find((node: Tree) => node.type === 'TextInput')
  return {
    selected: () => hosts('menuitem').map((node: Tree) => node.props.accessibilityState.selected),
    removes: () => hosts('button').map((node: Tree) => node.props.accessibilityLabel),
    choose: (at: number) => renderer.act(() => hosts('menuitem')[at].props.onPress()),
    remove: (at: number) => renderer.act(() => hosts('button')[at].props.onPress()),
    touch: () => renderer.act(() => field().props.onPress()),
    type: (text: string) => renderer.act(() => field().props.onChangeText(text)),
    key: (key: string) => renderer.act(() => field().props.onKeyPress({ nativeEvent: { key } })),
    text: () => field().props.value,
  }
}

test('a press chooses, a second takes away, and the list stays open and whole', () => {
  const seen: string[][] = []
  const people = combobox({ onValueChange: (value: string[]) => seen.push(value) })
  people.type('cy')
  assert.deepEqual(people.selected(), [false])
  people.choose(0)
  assert.equal(people.text(), '')
  assert.deepEqual(people.selected(), [false, false, true])
  people.choose(0)
  people.choose(2)
  assert.deepEqual(seen, [['c'], ['c', 'a'], ['a']])
  assert.deepEqual(people.removes(), ['Remove Ada'])
})

test('touching the field again opens the list its choice closed', () => {
  const one = combobox({ multiple: false, value: 'a', defaultOpen: false })
  assert.equal(one.selected().length, 0)
  one.touch()
  assert.equal(one.selected().length, 3, 'not only Ada, who is in the field')
  one.choose(2)
  assert.equal(one.text(), 'Cy')
  assert.equal(one.selected().length, 0)
  one.touch()
  assert.equal(one.selected().length, 3)
  one.type('c')
  assert.equal(one.selected().length, 1)
  one.touch()
  assert.equal(one.selected().length, 1, 'moving the cursor keeps what was typed')
})

test('a remove button and Backspace say what went, and a disabled one stays', () => {
  const said: string[] = []
  const original = stub.AccessibilityInfo.announceForAccessibility
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => said.push(text)
  try {
    const people = combobox({ defaultValue: ['a', 'c', 'b'] })
    assert.deepEqual(people.removes(), ['Remove Ada', 'Remove Cy'])
    people.type('x')
    people.key('Backspace')
    assert.deepEqual(said, [], 'the key was for the text')
    people.type('')
    people.key('Backspace')
    people.remove(0)
    people.key('Backspace')
    assert.deepEqual(said, ['Cy removed', 'Ada removed'])
    assert.deepEqual(people.removes(), [])
  } finally {
    stub.AccessibilityInfo.announceForAccessibility = original
  }
})
