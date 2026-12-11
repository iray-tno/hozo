// `@hozo/primitives`' ErrorBoundary on React Native (decision 017): the bare
// fallback is React Native's own View, Text and Pressable, announces itself,
// follows the system scheme and resets. Against the RN stub; no screen
// reader hears any of it here, and no device draws it.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')
const { ErrorBoundary } = require('../../primitives/src/error-boundary.native.tsx') as {
  ErrorBoundary: unknown
}

let broken = true
function Sometimes() {
  if (broken) throw new Error('boom')
  return react.createElement('Text', null, 'fine')
}

function render(props: Record<string, unknown>) {
  const announced: string[] = []
  const original = stub.AccessibilityInfo.announceForAccessibility
  const error = console.error
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => announced.push(text)
  // React logs every caught error; the test asserts on what was caught.
  console.error = () => {}
  let root: ReturnType<typeof renderer.create> | undefined
  try {
    renderer.act(() => {
      root = renderer.create(
        react.createElement(ErrorBoundary, props, react.createElement(Sometimes)),
      )
    })
  } finally {
    stub.AccessibilityInfo.announceForAccessibility = original
    console.error = error
  }
  return { root, announced }
}

const texts = (root: { root: { findAll: (match: (node: Tree) => boolean) => Tree[] } }) =>
  root.root
    .findAll((node: Tree) => node.type === 'Text')
    .map((node: Tree) => (node.props.children as unknown[] | string | undefined) ?? '')
    .flat()
    .filter((child: unknown) => typeof child === 'string')

test('the bare fallback is an announced alert with a header and a Try again button', () => {
  broken = true
  const { root, announced } = render({ details: false })
  const alert = root?.root.find((node: Tree) => node.props.accessibilityRole === 'alert')
  assert.equal(alert?.type, 'View')
  assert.ok(root?.root.find((node: Tree) => node.props.accessibilityRole === 'header'))
  const button = root?.root.find(
    (node: Tree) => node.type === 'Pressable' && node.props.accessibilityRole === 'button',
  )
  assert.ok(button)
  assert.deepEqual(announced, [
    'Something went wrong. This part of the app hit an error it could not recover from.',
  ])
  // No Reload: a production app cannot reload itself.
  assert.doesNotMatch(texts(root).join('|'), /Reload/)
  assert.doesNotMatch(texts(root).join('|'), /boom/, 'details off hides the error')
})

test('Try again renders the children again', () => {
  broken = true
  const { root } = render({ details: false })
  broken = false
  const error = console.error
  console.error = () => {}
  try {
    renderer.act(() => {
      root?.root
        .find((node: Tree) => node.type === 'Pressable')
        .props.onPress()
    })
  } finally {
    console.error = error
  }
  assert.deepEqual(texts(root), ['fine'])
})

test('it follows the system scheme, not the theme, and shows the stack when asked', () => {
  broken = true
  stub.Appearance.__hozoSetColorScheme('dark')
  try {
    const { root } = render({ details: true })
    const alert = root?.root.find((node: Tree) => node.props.accessibilityRole === 'alert')
    assert.equal(stub.StyleSheet.flatten(alert?.props.style).backgroundColor, '#111111')
    assert.match(texts(root).join('|'), /boom/)
  } finally {
    stub.Appearance.__hozoSetColorScheme('light')
  }
})
