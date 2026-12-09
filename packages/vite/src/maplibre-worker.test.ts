// MapLibre's worker reaches a Vite build (#2656).
//
// Installed packages, copied rather than linked, because what failed was a
// real one: `@hozo/maps` under `node_modules` with `maplibre-gl` beside it.
// The packages are stubs; what is under test is which files the build emits
// and the URL the placeholder module ends up holding.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { build, type Plugin } from 'vite'
import { isWorkerUrlPlaceholder, maplibreWorker } from './maplibre-worker.ts'

const roots: string[] = []
after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

function project() {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-maplibre-worker-'))
  roots.push(root)
  const maps = path.join(root, 'node_modules/@hozo/maps')
  write(
    path.join(maps, 'package.json'),
    JSON.stringify({ name: '@hozo/maps', type: 'module', exports: { '.': './dist/index.js' } }),
  )
  write(path.join(maps, 'dist/index.js'), "export { workerUrl } from './web/worker-url.js'\n")
  write(path.join(maps, 'dist/web/worker-url.js'), 'export const workerUrl = undefined\n')
  const maplibre = path.join(root, 'node_modules/maplibre-gl')
  write(
    path.join(maplibre, 'package.json'),
    JSON.stringify({ name: 'maplibre-gl', type: 'module', exports: { './dist/*': './dist/*' } }),
  )
  write(path.join(maplibre, 'dist/maplibre-gl-worker.mjs'), 'self.onmessage = () => {}\n')
  // A file with the placeholder's name that is not `@hozo/maps`'s.
  write(path.join(root, 'src/web/worker-url.ts'), 'export const workerUrl = "mine"\n')
  write(path.join(root, 'package.json'), JSON.stringify({ name: 'app', type: 'module' }))
  write(
    path.join(root, 'main.js'),
    "import { workerUrl } from '@hozo/maps'\nimport { workerUrl as mine } from './src/web/worker-url.ts'\nexport { workerUrl, mine }\n",
  )
  return { root, maps, maplibre }
}

test("only @hozo/maps's own worker-url module is the placeholder", () => {
  const { root, maps } = project()
  assert.equal(isWorkerUrlPlaceholder(path.join(maps, 'dist/web/worker-url.js')), true)
  assert.equal(isWorkerUrlPlaceholder(`${path.join(maps, 'dist/web/worker-url.js')}?v=1`), true)
  assert.equal(isWorkerUrlPlaceholder(path.join(root, 'src/web/worker-url.ts')), false)
  assert.equal(isWorkerUrlPlaceholder(path.join(maps, 'dist/index.js')), false)
})

test('a build emits the worker and hands @hozo/maps its URL', async () => {
  const { root } = project()
  const outDir = path.join(root, 'dist')
  await build({
    root,
    logLevel: 'silent',
    configFile: false,
    plugins: [maplibreWorker()],
    build: {
      outDir,
      // The stub worker is a few bytes, which Vite would inline as a data
      // URL; the real one is far past the limit.
      assetsInlineLimit: 0,
      rolldownOptions: { input: path.join(root, 'main.js'), preserveEntrySignatures: 'strict' },
    },
  })
  const files = readdirSync(path.join(outDir, 'assets'))
  const worker = files.find((file) => /^maplibre-gl-worker-[\w-]+\.mjs$/.test(file))
  assert.ok(worker, `no worker emitted, only ${files.join(', ')}`)
  const entry = files.find((file) => file.endsWith('.js')) as string
  const code = readFileSync(path.join(outDir, 'assets', entry), 'utf8')
  assert.match(code, new RegExp(`assets/${worker.replace(/[.-]/g, '\\$&')}`))
  // The app's own file of that name is left as it was written.
  assert.match(code, /[`"]mine[`"]/)
})

test('a pre-bundled @hozo/maps is pointed at the worker where it lies', () => {
  const { maps, maplibre } = project()
  const config = maplibreWorker().config as () => {
    optimizeDeps: { rolldownOptions: { plugins: Plugin[] } }
  }
  const [optimized] = config().optimizeDeps.rolldownOptions.plugins
  const load = optimized?.load as (id: string) => string | null
  const code = load(path.join(maps, 'dist/web/worker-url.js'))
  const served = `/@fs/${path.join(maplibre, 'dist/maplibre-gl-worker.mjs').replace(/\\/g, '/').replace(/^\//, '')}`
  assert.equal(code, `export const workerUrl = ${JSON.stringify(served)}\n`)
  assert.equal(load(path.join(maps, 'dist/index.js')), null)
})
