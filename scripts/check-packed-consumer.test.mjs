import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { NATIVE_TARGETS, WASI_TARGET } from '../packages/compiler/src/native-targets.ts'
import {
  consumerClosure,
  consumerEnvironment,
  prepareScaffoldedApp,
  WEB_CONSUMER_PACKAGES,
  workspaceYaml,
} from './check-packed-consumer.mjs'
import { mapSources } from './fixtures/packed-consumer/native/map-sources.mjs'

test('consumer closure packs transitive packages without adding them as app dependencies', () => {
  const manifests = new Map([
    ['core', { dependencies: { '@hozo/primitives': 'workspace:^', react: '^19' } }],
    ['primitives', { dependencies: { '@hozo/engine': 'workspace:^' } }],
    ['engine', {}],
  ])
  assert.deepEqual(consumerClosure(['core'], manifests), ['core', 'engine', 'primitives'])
  assert.throws(() => consumerClosure(['missing'], manifests), /not an installable/)
  manifests.set('engine', { private: true })
  assert.throws(() => consumerClosure(['core'], manifests), /not an installable/)
})

test('a cyclic manifest walk terminates', () => {
  assert.deepEqual(
    consumerClosure(
      ['a'],
      new Map([
        ['a', { dependencies: { '@hozo/b': 'workspace:^' } }],
        ['b', { dependencies: { '@hozo/a': 'workspace:^' } }],
      ]),
    ),
    ['a', 'b'],
  )
})

test('opt-in media, WebView and A2UI are explicit Web consumers, not borrowed through core', () => {
  assert.ok(WEB_CONSUMER_PACKAGES.includes('media'))
  assert.ok(WEB_CONSUMER_PACKAGES.includes('webview'))
  assert.ok(WEB_CONSUMER_PACKAGES.includes('a2ui'))
  assert.equal(new Set(WEB_CONSUMER_PACKAGES).size, WEB_CONSUMER_PACKAGES.length)
  const manifests = new Map(WEB_CONSUMER_PACKAGES.map((name) => [name, {}]))
  assert.deepEqual(consumerClosure(WEB_CONSUMER_PACKAGES, manifests), [...manifests.keys()].sort())
  assert.throws(
    () => consumerClosure(WEB_CONSUMER_PACKAGES, new Map([['core', {}]])),
    /not an installable/,
  )
})

test('consumer subprocesses cannot borrow a development binding or global module path', () => {
  const original = {
    PATH: '/bin',
    NODE_PATH: '/repo/node_modules',
    HOZO_NATIVE_BINDING: '/repo/dev.node',
    node_options: '--conditions=react-native',
  }
  assert.deepEqual(consumerEnvironment(original), { PATH: '/bin' })
  assert.ok(original.NODE_PATH)
})

test('bundle checks inspect flat and recursively indexed Metro source maps', () => {
  assert.deepEqual(mapSources({ sources: ['a.js'] }), ['a.js'])
  assert.deepEqual(
    mapSources({
      sections: [
        { map: { sources: ['a.js'] } },
        { map: { sections: [{ map: { sources: ['b.js'] } }] } },
      ],
    }),
    ['a.js', 'b.js'],
  )
  assert.throws(() => mapSources({ sections: [{ url: 'external.map' }] }))
})

test('the WASI run leaves Hozo nothing native to load, and Vite its own binding', () => {
  const tarballs = { '@hozo/compiler': 'file:/c.tgz' }
  const native = workspaceYaml(tarballs)
  assert.doesNotMatch(native, /supportedArchitectures|'-'/)
  const wasi = workspaceYaml(tarballs, { wasi: true })
  assert.match(wasi, /supportedArchitectures:\n {2}cpu:\n {4}- current\n {4}- wasm32\n/)
  for (const target of NATIVE_TARGETS)
    assert.ok(
      wasi.includes(`  '${target.packageName}': '-'`),
      `${target.packageName} is not removed`,
    )
  assert.ok(!wasi.includes(`'${WASI_TARGET.packageName}': '-'`))
  assert.ok(wasi.includes("  '@hozo/compiler': 'file:/c.tgz'"))
})

test('prepareScaffoldedApp rewrites @hozo/* dependencies to local tarballs and writes workspace overrides', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'packed-scaffold-'))
  try {
    writeFileSync(
      path.join(dir, 'package.json'),
      `${JSON.stringify({ name: 'created-vite', dependencies: { '@hozo/core': '^0.11.0', react: '^19.2.8' }, devDependencies: { '@hozo/vite': '^0.11.0', vite: '^8.2.4' } }, null, 2)}\n`,
    )
    const tarballs = {
      '@hozo/core': 'file:/t/hozo-core.tgz',
      '@hozo/vite': 'file:/t/hozo-vite.tgz',
    }
    prepareScaffoldedApp(dir, tarballs, workspaceYaml(tarballs))
    const manifest = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
    assert.equal(manifest.dependencies['@hozo/core'], 'file:/t/hozo-core.tgz')
    assert.equal(manifest.dependencies.react, '^19.2.8')
    assert.equal(manifest.devDependencies['@hozo/vite'], 'file:/t/hozo-vite.tgz')
    const ws = readFileSync(path.join(dir, 'pnpm-workspace.yaml'), 'utf8')
    assert.ok(ws.includes("'@hozo/core': 'file:/t/hozo-core.tgz'"))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
