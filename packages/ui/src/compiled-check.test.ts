import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { isCompiled, warnIfUncompiled } from './compiled-check.js'

// These tests are built with `tsc` alone, so this file is the uncompiled case.
const before = process.env.NODE_ENV
afterEach(() => {
  if (before === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = before
})

function warnings(env: string): string[] {
  const seen: string[] = []
  const warn = console.warn
  console.warn = (message: string) => seen.push(message)
  process.env.NODE_ENV = env
  try {
    warnIfUncompiled()
  } finally {
    console.warn = warn
  }
  return seen
}

test('a package nothing compiled says so in development', () => {
  assert.equal(isCompiled(), false)
  const [message, ...rest] = warnings('development')
  assert.match(message ?? '', /no Hozo build compiled this package/)
  assert.deepEqual(rest, [])
})

test('production and unit tests hear nothing', () => {
  assert.deepEqual(warnings('production'), [])
  assert.deepEqual(warnings('test'), [])
})
