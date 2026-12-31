// `@hozo/patterns`' Checkbox and Switch on React Native: every string of a
// label is in a `Text`, however the label is written. Against the RN stub.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

function render(name: 'Checkbox' | 'Switch', props: Record<string, unknown>, children: unknown[]) {
  const control = require('../../patterns/src/toggle.native.tsx')[name]
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(control, props, ...children))
  })
  const mounted = root as NonNullable<typeof root>
  const tree = mounted.toJSON() as Tree
  mounted.unmount()
  return tree
}

/** Each string, with whether a Text holds it: one that none holds is not drawn. */
const strings = (node: Tree | string, inText = false): [string, boolean][] =>
  typeof node === 'string'
    ? [[node, inText]]
    : (node.children ?? []).flatMap((child: Tree | string) =>
        strings(child, inText || node.type === 'Text'),
      )

for (const name of ['Checkbox', 'Switch'] as const) {
  test(`a ${name} label written as several children is drawn, in one Text`, () => {
    const drawn = (...children: unknown[]) => strings(render(name, {}, children))
    assert.deepEqual(drawn('Tell ', 'Ada'), [['Tell Ada', true]])
    assert.deepEqual(drawn(3), [['3', true]])
    assert.deepEqual(
      drawn('I accept the ', react.createElement(stub.Text, { key: 'terms' }, 'terms')),
      [
        ['I accept the ', true],
        ['terms', true],
      ],
    )
  })
}

test('a mixed Checkbox is named by a label written as several children', () => {
  // TalkBack reads "mixed" in place of the label unless it is given (#2932).
  const tree = render('Checkbox', { checked: 'mixed' }, ['Tell ', 'Ada'])
  assert.equal(tree.props.accessibilityLabel, 'Tell Ada')
})
