// The check every Native render here goes through: text outside a `Text` fails
// the test that drew it.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const { createElement: h, useState } = require('react')
const renderer = require('react-test-renderer')
const { Pressable, Text, View } = require('react-native')

const mount = (element: unknown) => renderer.act(() => void renderer.create(element))
const refused = /draws text only in a Text: "lost" in /

test('text in a View or a Pressable fails, and in a Text it does not', () => {
  mount(h(View, null, h(Text, null, 'kept')))
  assert.throws(() => mount(h(View, null, 'lost')), refused)
  assert.throws(() => mount(h(Pressable, null, () => 'lost')), refused)
  assert.throws(() => mount(h(View, null, h(Text, null, 'kept'), 'lost')), refused)
  // The nearest host decides, as in React Native.
  assert.throws(() => mount(h(Text, null, h(View, null, 'lost'))), refused)
})

test('a number is text too', () => {
  assert.throws(() => mount(h(View, null, 3)), /"3" in View/)
})

test('text that an update or an async act puts there fails as well', async () => {
  let say: (word: string | null) => void = () => {}
  const Late = () => {
    const [word, setWord] = useState(null)
    say = setWord
    return h(View, null, word)
  }
  mount(h(Late))
  assert.throws(() => renderer.act(() => say('lost')), refused)
  mount(h(Late))
  await assert.rejects(
    renderer.act(async () => say('lost')),
    refused,
  )
})

test('a DOM tag or a stand-in for a native control is not checked', () => {
  mount(h('div', null, 'web'))
  mount(h('NativeSwitchHost', null, 'label'))
})
