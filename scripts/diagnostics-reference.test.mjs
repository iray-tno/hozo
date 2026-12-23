// The build prints an address on the documentation site, which nothing else
// would notice going stale: the page still builds, and the link still looks right.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { diagnosticUrl } from '../packages/compiler/src/diagnostics.ts'
import { buildReference } from './diagnostics-reference.mjs'

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const { codes } = JSON.parse(read('packages/compiler/diagnostics.json'))

test('every code a build can print has a heading its link lands on', () => {
  const headings = new Set(
    [...buildReference().matchAll(/^### `(\w+)`$/gm)].map(([, code]) => code),
  )
  for (const [code, entry] of Object.entries(codes)) {
    if (entry.unreachable) continue
    assert.ok(headings.has(code), code)
    assert.equal(new URL(diagnosticUrl(code)).hash, `#${code.toLowerCase()}`)
  }
})

test('the link goes to where the site is published', () => {
  const config = read('apps/landing/astro.config.mjs')
  const { origin, pathname } = new URL(diagnosticUrl('X'))
  assert.ok(config.includes(`'${origin}'`), `${origin} is not the site in astro.config.mjs`)
  assert.equal(pathname, '/hozo/docs/reference/diagnostics/')
})

test('no explanation sends a user to something only this repository has', () => {
  for (const [code, { summary }] of Object.entries(codes))
    assert.doesNotMatch(summary, /§|\bproposal\b|\bdecision \d|\(#\d+\)|\w::\w/, code)
})
