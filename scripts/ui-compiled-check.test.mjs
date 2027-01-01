// The other half of packages/ui/src/compiled-check.test.ts: compiled by either
// backend, the probe reads as compiled. If an emitter changes its output so
// that it does not, every correctly set up app would be told that it is not.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { compile, compileNative } from '../packages/compiler/dist/index.js'

const source = readFileSync(
  new URL('../packages/ui/src/compiled-check.tsx', import.meta.url),
  'utf8',
)

// The probe is the only JSX in the file.
const probeOf = (result) => result[0].jsx

test('on the Web the probe is a DOM element', () => {
  assert.match(probeOf(compile(source, 'compiled-check.tsx')), /^\s*<div\b/)
})

test('on React Native the probe has a style and no className', () => {
  const probe = probeOf(compileNative(source, 'compiled-check.tsx'))
  assert.match(probe, /style=/)
  assert.doesNotMatch(probe, /className/)
})
