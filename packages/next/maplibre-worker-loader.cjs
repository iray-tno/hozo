// Hands `@hozo/maps` the URL of MapLibre's worker, under webpack and
// Turbopack alike (#2656).
//
// `maplibre-gl` finds its worker as a file beside its own module, by a URL it
// builds at run time, so neither bundler sees the reference: the worker is
// not emitted and every map draws its background and nothing else.
// `@hozo/maps` reads the URL from its own `web/worker-url` module, which says
// `undefined`; this loader replaces that module with an import of the worker
// file, which `withHozo` also declares an asset, so the bundler emits it and
// the import is its URL.
//
// Plain CommonJS at the package root for the reason `loader.cjs` gives: the
// bundler runs it as it is. A file of the same name that is not
// `@hozo/maps`'s own passes through unchanged.

const { readFileSync } = require('node:fs')
const path = require('node:path')

const owners = new Map()

function isPlaceholder(file) {
  const manifest = path.join(path.dirname(file), '..', '..', 'package.json')
  let owned = owners.get(manifest)
  if (owned === undefined) {
    try {
      owned = JSON.parse(readFileSync(manifest, 'utf8')).name === '@hozo/maps'
    } catch {
      owned = false
    }
    owners.set(manifest, owned)
  }
  return owned
}

module.exports = function maplibreWorkerLoader(source) {
  if (!isPlaceholder(this.resourcePath)) return source
  return [
    "import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs'",
    // A string either way: webpack's asset is one, and Turbopack's may not be.
    'const url = String(workerUrl)',
    'export { url as workerUrl }',
    '',
  ].join('\n')
}
