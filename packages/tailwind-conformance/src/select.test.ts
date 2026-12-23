/** `Select` on React Native (#2933): a field with a value, and a sheet of radios. */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
// biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
type Tree = any

const { HozoSelect } = require('../../patterns/src/index.native.ts')

test('the field keeps its name and says its value, and a radio chooses and closes', () => {
  const seen: string[] = []
  let tree: Tree
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(HozoSelect, {
        accessibilityLabel: 'Language',
        placeholder: 'Choose',
        options: [
          { value: 'en', label: 'English', disabled: true },
          { label: 'Asia', options: [{ value: 'ja', label: 'Japanese', description: 'Nihongo' }] },
        ],
        onValueChange: (value: string) => seen.push(value),
      }),
    )
  })
  const role = (name: string) =>
    tree.root.findAll(
      (node: Tree) => typeof node.type === 'string' && node.props.accessibilityRole === name,
    )
  const field = () => role('combobox')[0].props
  const said = () => [
    field().accessibilityLabel,
    field().accessibilityValue.text,
    field().accessibilityState.expanded,
  ]
  assert.deepEqual(said(), ['Language', 'Choose', false])
  renderer.act(() => field().onPress())
  assert.deepEqual(said(), ['Language', 'Choose', true])
  assert.deepEqual(
    role('radio').map((node: Tree) => [
      node.props.accessibilityLabel,
      node.props.accessibilityHint,
      node.props.accessibilityState,
    ]),
    [
      ['English', undefined, { checked: false, disabled: true }],
      ['Japanese', 'Nihongo', { checked: false, disabled: undefined }],
    ],
  )
  renderer.act(() => role('radio')[1].props.onPress())
  assert.deepEqual(said(), ['Language', 'Japanese', false])
  assert.deepEqual(seen, ['ja'])
})
