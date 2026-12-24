// A one-line field on iOS (#2978's screenshots): the text of a line taller
// than its font is drawn at the bottom of the field and cut off there.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

function styleOf(props: Record<string, unknown>) {
  const { HozoTextInput } = require('../../primitives/src/text-input.native.tsx')
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(HozoTextInput, props))
  })
  return stub.StyleSheet.flatten(root.root.findByType('TextInput').props.style)
}

// `Input`'s: `border px-3 py-2 text-sm`.
const INPUT = { borderWidth: 1, paddingTop: 8, paddingBottom: 8, fontSize: 14, lineHeight: 20 }

test('a line height becomes the height of a one-line field on iOS', () => {
  for (const props of [{ style: INPUT }, { hozoStyle: () => INPUT }]) {
    const style = styleOf(props)
    assert.equal('lineHeight' in style, false)
    assert.equal(style.minHeight, 38, 'the line, its padding and its border')
    assert.equal(style.fontSize, 14)
  }
})

test('a height the author gave stays', () => {
  assert.equal(styleOf({ style: { ...INPUT, minHeight: 48 } }).minHeight, 48)
  assert.equal(styleOf({ style: { ...INPUT, minHeight: 10 } }).minHeight, 38)
  const fixed = styleOf({ style: { ...INPUT, height: 44 } })
  assert.deepEqual([fixed.height, fixed.minHeight, fixed.lineHeight], [44, undefined, undefined])
  assert.equal(styleOf({ style: { ...INPUT, minHeight: '50%' } }).minHeight, '50%')
})

test('several lines, and Android, keep the line height', () => {
  assert.equal(styleOf({ style: INPUT, multiline: true }).lineHeight, 20)
  stub.Platform.OS = 'android'
  try {
    assert.deepEqual(styleOf({ style: INPUT }), INPUT)
  } finally {
    stub.Platform.OS = 'ios'
  }
})
