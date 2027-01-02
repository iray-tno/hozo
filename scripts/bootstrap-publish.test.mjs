import assert from 'node:assert/strict'
import test from 'node:test'

import {
  bootstrapPlan,
  registryEntry,
  resolveCrateTarget,
  resolveNpmTarget,
} from './bootstrap-publish.mjs'
import { applyMetadata, metadataFor, PACKAGE_NAMES, VERSION } from './package-metadata.mjs'

const workspace = [
  {
    directory: '/repo/packages/new-package',
    json: { name: '@hozo/new-package', version: VERSION },
  },
  {
    directory: '/repo/packages/test-reporter',
    json: { name: '@hozo/test-reporter', version: '0.0.0', private: true },
  },
]

test('an intended public workspace package is a bootstrap target', () => {
  // Use an existing generated package directory: the public-package allowlist
  // is deliberately independent of the caller's invented fixture names.
  const target = resolveNpmTarget('@hozo/core')
  assert.equal(target.kind, 'workspace')
  assert.equal(target.path, 'packages/core')
})

test('unscoped create-hozo is release-listed and admitted for bootstrap', async () => {
  assert.ok(PACKAGE_NAMES.includes('create-hozo'))
  const plan = await bootstrapPlan('npm', 'create-hozo', {
    fetch: async () => ({ status: 404, ok: false }),
  })
  assert.equal(plan.kind, 'workspace')
  assert.equal(plan.name, 'create-hozo')
  assert.equal(plan.path, 'packages/create-hozo')
  assert.equal(plan.version, VERSION)
})

test('source-distributed UI is release-listed and admitted for bootstrap', async () => {
  assert.ok(PACKAGE_NAMES.includes('ui'))
  const metadata = metadataFor('ui')
  assert.equal(metadata.main, './src/index.ts')
  assert.equal(metadata.types, './src/index.ts')
  assert.equal(metadata.exports['.'], './src/index.ts')
  assert.equal(metadata.exports['./theme.css'], './src/theme.css')
  // `index.ts` holds the development warning about a missing build.
  assert.deepEqual(metadata.sideEffects, ['./src/**/*.css', './src/index.ts'])
  assert.ok(metadata.files.includes('src'))
  assert.ok(metadata.files.includes('CHANGELOG.md'))
  assert.ok(metadata.files.includes('!src/**/*.hozo.css'))
  assert.ok(!metadata.files.includes('dist'))
  const plan = await bootstrapPlan('npm', '@hozo/ui', {
    fetch: async () => ({ status: 404, ok: false }),
  })
  assert.equal(plan.kind, 'workspace')
  assert.equal(plan.path, 'packages/ui')
  assert.equal(plan.version, VERSION)
})

test('private and unknown npm names are refused', () => {
  assert.throws(
    () => resolveNpmTarget('@hozo/test-reporter', workspace, []),
    /private and cannot be published/,
  )
  assert.throws(() => resolveNpmTarget('@hozo/missing', workspace, []), /not a package declared/)
})

test('the WASI fallback is a bootstrap target with its own job', () => {
  const target = resolveNpmTarget('@hozo/compiler-wasm32-wasi', [], [])
  assert.deepEqual(
    { kind: target.kind, triple: target.triple, artifact: target.artifact, musl: target.musl },
    {
      kind: 'wasi',
      triple: 'wasm32-wasip1-threads',
      artifact: 'compiler-wasm32-wasi',
      musl: false,
    },
  )
})

test('a declared native target carries the runner and triple into the plan', () => {
  const target = resolveNpmTarget(
    '@hozo/compiler-new-platform',
    [],
    [
      {
        packageName: '@hozo/compiler-new-platform',
        triple: 'new-platform',
        runner: 'ubuntu-latest',
        libc: 'musl',
      },
    ],
  )
  assert.deepEqual(
    {
      kind: target.kind,
      triple: target.triple,
      runner: target.runner,
      musl: target.musl,
    },
    { kind: 'native', triple: 'new-platform', runner: 'ubuntu-latest', musl: true },
  )
  assert.equal(target.artifact, 'compiler-new-platform')
})

test('only publishable workspace crates are admitted', () => {
  const metadata = {
    packages: [
      {
        name: 'hozo_new',
        version: VERSION,
        publish: null,
        manifest_path: '/repo/crates/hozo_new/Cargo.toml',
      },
      {
        name: 'hozo_binding',
        version: VERSION,
        publish: [],
        manifest_path: '/repo/crates/hozo_binding/Cargo.toml',
      },
    ],
  }
  assert.equal(resolveCrateTarget('hozo_new', metadata).kind, 'crate')
  assert.throws(() => resolveCrateTarget('hozo_binding', metadata), /publish = false/)
  assert.throws(() => resolveCrateTarget('hozo_missing', metadata), /not a crate declared/)
})

test('npm and crate targets on a different release version are refused', () => {
  assert.throws(
    () =>
      resolveNpmTarget('@hozo/core', [
        { directory: '/repo/packages/core', json: { name: '@hozo/core', version: '0.0.0' } },
      ]),
    /is on 0\.0\.0; the release version is/,
  )
  assert.throws(
    () =>
      resolveCrateTarget('hozo_new', {
        packages: [
          {
            name: 'hozo_new',
            version: '0.0.0',
            publish: null,
            manifest_path: '/repo/crates/hozo_new/Cargo.toml',
          },
        ],
      }),
    /is on 0\.0\.0; the release version is/,
  )
})

test('navigation typed-factory peer keeps the release floor and pre-1.0 ceiling', () => {
  // The generator owns this override; Changesets otherwise loses the ceiling.
  const generated = JSON.parse(applyMetadata('navigation').text)
  assert.equal(generated.version, VERSION)
  assert.equal(generated.peerDependencies['@hozo/core'], `>=${VERSION} <1`)
})

test('registry lookup distinguishes a missing name from an outage', async () => {
  const plan = { registry: 'npm', name: '@hozo/new-package' }
  assert.equal(await registryEntry(plan, async () => ({ status: 404, ok: false })), undefined)
  await assert.rejects(
    registryEntry(plan, async () => ({ status: 503, ok: false })),
    /failed with 503/,
  )
})

test('bootstrap refuses a name the registry already owns', async () => {
  await assert.rejects(
    bootstrapPlan('npm', '@hozo/core', {
      fetch: async () => ({
        status: 200,
        ok: true,
        json: async () => ({ 'dist-tags': { latest: '0.1.0' } }),
      }),
    }),
    /already exists.*bootstrap credentials may only create names/,
  )
})
