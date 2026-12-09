// MapLibre's worker under Next.js (#2656). Both bundlers building the
// `/map` page of `examples/next-demo` is the end-to-end check; this pins the
// loader's choice of which file to replace, and the Next versions whose
// Turbopack is given the rules.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { maplibreWorkerTurbopackRules } from './maplibre-worker.ts'

const loader = createRequire(import.meta.url)('../maplibre-worker-loader.cjs') as (
  this: { resourcePath: string },
  source: string,
) => string

const roots: string[] = []
after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

function tempRoot() {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-next-maplibre-'))
  roots.push(root)
  return root
}

test("only @hozo/maps's own worker-url module is replaced", () => {
  const root = tempRoot()
  const maps = path.join(root, 'node_modules/@hozo/maps')
  write(path.join(maps, 'package.json'), JSON.stringify({ name: '@hozo/maps' }))
  write(path.join(root, 'package.json'), JSON.stringify({ name: 'app' }))
  const placeholder = 'export const workerUrl = undefined\n'

  const replaced = loader.call(
    { resourcePath: path.join(maps, 'dist/web/worker-url.js') },
    placeholder,
  )
  assert.match(replaced, /from 'maplibre-gl\/dist\/maplibre-gl-worker\.mjs'/)
  assert.match(replaced, /export \{ url as workerUrl \}/)

  const mine = 'export const workerUrl = "mine"\n'
  assert.equal(loader.call({ resourcePath: path.join(root, 'src/web/worker-url.js') }, mine), mine)
})

test('Turbopack is given the rules from Next 16.2, whose rules take a type', () => {
  for (const [version, expected] of [
    ['15.5.0', false],
    ['16.1.9', false],
    ['16.2.0', true],
    ['17.0.0', true],
  ] as const) {
    const root = tempRoot()
    write(path.join(root, 'package.json'), JSON.stringify({ name: 'app' }))
    write(
      path.join(root, 'node_modules/next/package.json'),
      JSON.stringify({ name: 'next', version }),
    )
    const rules = maplibreWorkerTurbopackRules(root)
    assert.equal('maplibre-gl-worker.mjs' in rules, expected, version)
  }
})
