/** `CheckboxGroup` on React Native (#2932): what a press chooses, and what is said. */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
// biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
type Tree = any

const { HozoCheckboxGroup } = require('../../patterns/src/index.native.ts')

const options = [
  { value: 'mon', label: 'Monday' },
  { value: 'tue', label: 'Tuesday' },
  { value: 'sun', label: 'Sunday', disabled: true },
]

function group(props: Tree) {
  let tree: Tree
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(HozoCheckboxGroup, { label: 'Days', options, ...props }),
    )
  })
  const boxes = () =>
    tree.root
      .findAll((node: Tree) => typeof node.type === 'string')
      .filter((node: Tree) => node.props.accessibilityRole === 'checkbox')
  return {
    states: () => boxes().map((node: Tree) => node.props.accessibilityState.checked),
    names: () => boxes().map((node: Tree) => node.props.accessibilityLabel),
    hints: () => boxes().map((node: Tree) => node.props.accessibilityHint),
    press: (at: number) => renderer.act(() => boxes()[at].props.onPress()),
  }
}

test('select-all goes from mixed to all to none, and leaves the disabled option alone', () => {
  const seen: string[][] = []
  const days = group({
    selectAllLabel: 'Every day',
    defaultValue: ['mon'],
    onValueChange: (value: string[]) => seen.push(value),
  })
  assert.deepEqual(days.states(), ['mixed', true, false, false])
  days.press(0)
  assert.deepEqual(days.states(), [true, true, true, false])
  days.press(2)
  assert.deepEqual(days.states(), ['mixed', true, false, false])
  days.press(0)
  days.press(0)
  assert.deepEqual(days.states(), [false, false, false, false])
  assert.deepEqual(seen, [['mon', 'tue'], ['mon'], ['mon', 'tue'], []])
})

test('the first box that can be reached carries the question, the error and the rules', () => {
  const said = 'Days. Choose a day. When we deliver'
  const words = { error: 'Choose a day.', description: 'When we deliver' }
  assert.deepEqual(group({ ...words, selectAllLabel: 'Every day' }).hints(), [
    said,
    undefined,
    undefined,
    undefined,
  ])
  assert.deepEqual(group({ ...words, options: [...options].reverse() }).hints(), [
    undefined,
    said,
    undefined,
  ])
})

test('a mixed box is given its name, which Android drops otherwise', () => {
  const days = group({ selectAllLabel: 'Every day', defaultValue: ['mon'] })
  assert.deepEqual(days.names(), ['Every day', undefined, undefined, undefined])
  days.press(0)
  assert.deepEqual(days.names(), [undefined, undefined, undefined, undefined])
})
