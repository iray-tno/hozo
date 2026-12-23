/**
 * `InputGroup` (#2930): the group draws what the field in it reports.
 *
 * The shared context is what both platforms use, so its rules are asked of
 * the Native half here; pressing and the one ring are asked of Chrome in
 * `examples/storybook-demo/scripts/input-group.test.mjs`.
 */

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

const { HozoInputGroup, useInputGroupField } = require('../../form/src/index.native.ts')

function Field({ invalid = false, disabled = false, ...rest }: Tree) {
  const { inGroup, ...field } = useInputGroupField({ invalid, disabled, ...rest })
  return react.createElement(stub.TextInput, { ...field, inGroup })
}

let drawn = ''
const look = (state: Tree) => {
  drawn = Object.keys(state)
    .filter((key) => state[key])
    .join(' ')
  return ''
}

function render(props: Tree, focus = () => {}) {
  let tree: Tree
  const element = (next: Tree) =>
    react.createElement(HozoInputGroup, { className: look }, react.createElement(Field, next))
  renderer.act(() => {
    tree = renderer.create(element(props), { createNodeMock: () => ({ focus }) })
  })
  return {
    update: (next: Tree) => renderer.act(() => tree.update(element(next))),
    look: () => drawn,
    box: () => tree.root.findByType('Pressable').props,
    field: () => tree.root.findByType('TextInput').props,
  }
}

test('the group shows the focus, the error and the disabled state of its field', () => {
  const group = render({})
  assert.equal(group.look(), '')
  renderer.act(() => group.field().onFocus({}))
  assert.equal(group.look(), 'focused')
  group.update({ invalid: true })
  assert.equal(group.look(), 'focused invalid')
  // Some hosts never say a field blurred when it was disabled under focus.
  group.update({ disabled: true })
  assert.equal(group.look(), 'disabled')
})

test("the field's own handlers and ref still run", () => {
  const seen: string[] = []
  const ref = { current: null }
  const group = render({
    ref,
    onFocus: () => seen.push('focus'),
    onBlur: () => seen.push('blur'),
  })
  assert.notEqual(ref.current, null)
  renderer.act(() => group.field().onFocus({}))
  renderer.act(() => group.field().onBlur({}))
  assert.deepEqual(seen, ['focus', 'blur'])
  assert.equal(group.look(), '')
})

test('a press on the box focuses the field, and the box is no element of its own', () => {
  let focused = 0
  const group = render({}, () => {
    focused++
  })
  assert.equal(group.box().accessible, false)
  assert.equal(group.box().focusable, false)
  group.box().onPress()
  assert.equal(focused, 1)
  group.update({ disabled: true })
  assert.equal(group.box().disabled, true)
})

test('outside a group a field is given back what it gave', () => {
  const onFocus = () => {}
  const ref = { current: null }
  let tree: Tree
  renderer.act(() => {
    tree = renderer.create(react.createElement(Field, { onFocus, ref }))
  })
  const props = tree.root.findByType('TextInput').props
  assert.equal(props.inGroup, false)
  assert.equal(props.onFocus, onFocus)
})
