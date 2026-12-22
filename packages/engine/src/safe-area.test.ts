import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { useHozoProvidedSafeArea, useHozoSafeArea } from './safe-area.native.ts'

// This host has no `react-native-safe-area-context`, which is the app the two
// hooks have to disagree about.
const read = (hook: () => unknown) => {
  let seen: unknown
  const Probe = () => {
    seen = hook()
    return null
  }
  renderToString(createElement(Probe))
  return seen
}

const NONE = { top: 0, right: 0, bottom: 0, left: 0 }

test('a component insetting itself reads zeros without the package, and says nothing', (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  assert.deepEqual(read(useHozoProvidedSafeArea), NONE)
  assert.equal(warn.mock.callCount(), 0, 'loading the module and reading the context are silent')
})

test('a safe-area class without the package reads zeros and warns once, when it renders', (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  assert.deepEqual(read(useHozoSafeArea), NONE)
  assert.deepEqual(read(useHozoSafeArea), NONE)
  assert.equal(warn.mock.callCount(), 1)
  assert.match(String(warn.mock.calls[0]?.arguments[0]), /react-native-safe-area-context/)
})

test('a second copy of the package is named as one, not as a missing package', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  // What React Native throws when a second copy registers its view.
  const host = globalThis as { require?: unknown }
  const before = host.require
  host.require = () => {
    throw new Error('Tried to register two views with the same name RNCSafeAreaProvider')
  }
  t.after(() => {
    host.require = before
  })
  const second: typeof import('./safe-area.native.ts') = await import(
    `./safe-area.native.ts?${'second-copy'}`
  )
  assert.deepEqual(read(second.useHozoSafeArea), NONE)
  const said = String(warn.mock.calls[0]?.arguments[0])
  assert.match(said, /two copies of `react-native-safe-area-context`/)
  assert.doesNotMatch(said, /not installed/)
})
