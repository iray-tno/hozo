import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { isPublished, platformPackages, publishNew } from './publish-platform-packages.mjs'

const registry = (versions) => async (url) => {
  const [, name, version] = /^https:\/\/registry\.npmjs\.org\/(.+)\/([^/]+)$/.exec(url)
  const known = versions[decodeURIComponent(name)] ?? []
  return { status: known.includes(version) ? 200 : 404, ok: known.includes(version) }
}

test('a version the registry has is skipped and the rest are published', async () => {
  const published = []
  const lines = []
  const result = await publishNew(
    [
      { dir: 'a', manifest: { name: '@hozo/compiler-wasm32-wasi', version: '0.6.0' } },
      { dir: 'b', manifest: { name: '@hozo/compiler-linux-x64-gnu', version: '0.6.0' } },
    ],
    {
      fetch: registry({
        '@hozo/compiler-wasm32-wasi': ['0.6.0'],
        '@hozo/compiler-linux-x64-gnu': ['0.5.1'],
      }),
      publish: (dir) => published.push(dir),
      log: (line) => lines.push(line),
    },
  )
  assert.deepEqual(published, ['b'], 'only the version npm lacks is uploaded')
  assert.deepEqual(result, {
    published: ['@hozo/compiler-linux-x64-gnu@0.6.0'],
    skipped: ['@hozo/compiler-wasm32-wasi@0.6.0'],
  })
  assert.match(lines.join('\n'), /compiler-wasm32-wasi@0\.6\.0 is already on npm/)
})

test('a registry outage fails rather than guessing', async () => {
  const outage = async () => ({ status: 503, ok: false })
  await assert.rejects(isPublished('@hozo/compiler', '0.6.0', outage), /failed with 503/)
  await assert.rejects(
    publishNew([{ dir: 'a', manifest: { name: '@hozo/compiler', version: '0.6.0' } }], {
      fetch: outage,
      publish: () => assert.fail('nothing is published when the lookup fails'),
    }),
    /failed with 503/,
  )
})

test('the scoped name is encoded the way the registry expects', async () => {
  let asked
  await isPublished('@hozo/compiler-wasm32-wasi', '0.6.0', async (url) => {
    asked = url
    return { status: 404, ok: false }
  })
  assert.equal(asked, 'https://registry.npmjs.org/@hozo%2Fcompiler-wasm32-wasi/0.6.0')
})

test('only directories with a manifest are packages', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-platform-'))
  try {
    for (const [dir, name] of [
      ['compiler-wasm32-wasi', '@hozo/compiler-wasm32-wasi'],
      ['compiler-darwin-arm64', '@hozo/compiler-darwin-arm64'],
    ]) {
      mkdirSync(path.join(root, dir))
      writeFileSync(
        path.join(root, dir, 'package.json'),
        JSON.stringify({ name, version: '1.0.0' }),
      )
    }
    mkdirSync(path.join(root, 'npm'))
    writeFileSync(path.join(root, 'order.txt'), '')
    assert.deepEqual(
      platformPackages(root).map((entry) => entry.manifest.name),
      ['@hozo/compiler-darwin-arm64', '@hozo/compiler-wasm32-wasi'],
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
