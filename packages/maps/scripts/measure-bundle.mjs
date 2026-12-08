// RFC 022 §6.3: what a Web screen pays for a map. Builds two screens with
// esbuild, minified and split the way an app bundler splits them, and prints
// what each loads at startup and what the map loads when it mounts:
//
//   node scripts/measure-bundle.mjs
//
// `without`: React rendering a paragraph. `with`: the same screen with a
// `Map`, a `GeoJSONSource`, a `Layer` and a `Marker` from `@hozo/maps`.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const root = resolve(import.meta.dirname, '..')

const screens = {
  without: `
    import { createRoot } from 'react-dom/client'
    createRoot(document.getElementById('root')).render(<p>Stations near the office</p>)
  `,
  with: `
    import { createRoot } from 'react-dom/client'
    import { GeoJSONSource, Layer, Map, Marker } from '${root.replaceAll('\\', '/')}/src/index.ts'
    const stations = { type: 'FeatureCollection', features: [] }
    createRoot(document.getElementById('root')).render(
      <>
        <p>Stations near the office</p>
        <Map mapStyle="https://demotiles.maplibre.org/style.json" accessibilityLabel="Stations" style={{ height: 320 }}>
          <GeoJSONSource data={stations}>
            <Layer type="circle" />
          </GeoJSONSource>
          <Marker lngLat={[139.76, 35.68]}><button type="button">Office</button></Marker>
        </Map>
      </>,
    )
  `,
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`

function sizes(files) {
  const bytes = files.map((file) => readFileSync(file))
  const sum = (measure) => bytes.reduce((total, b) => total + measure(b), 0)
  return {
    minified: sum((b) => b.length),
    gzip: sum((b) => gzipSync(b, { level: 9 }).length),
    brotli: sum((b) => brotliCompressSync(b).length),
  }
}

const out = mkdtempSync(join(tmpdir(), 'hozo-maps-bundle-'))
const rows = []
try {
  for (const [name, source] of Object.entries(screens)) {
    const dir = join(out, name)
    const entry = join(out, `${name}.jsx`)
    writeFileSync(entry, source)
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      minify: true,
      splitting: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      jsx: 'automatic',
      define: { 'process.env.NODE_ENV': '"production"' },
      // Resolve React and maplibre-gl from this package, as an app would
      // from its own node_modules.
      nodePaths: [join(root, 'node_modules')],
      outdir: dir,
      metafile: true,
      logLevel: 'error',
    })
    // What the entry loads before it runs, following static imports only;
    // a dynamic import is a chunk fetched later.
    const outputs = result.metafile.outputs
    const entryFile = Object.keys(outputs).find((file) => outputs[file].entryPoint)
    const startup = new Set()
    const visit = (file) => {
      if (startup.has(file)) return
      startup.add(file)
      for (const imported of outputs[file].imports) {
        if (imported.kind === 'import-statement') visit(imported.path)
      }
    }
    visit(entryFile)
    const js = Object.keys(outputs).filter((file) => file.endsWith('.js'))
    const later = js.filter((file) => !startup.has(file))
    // findNativeStyleGaps reads the style spec; a screen that does not call
    // it should not carry it.
    const spec = Object.keys(result.metafile.inputs).filter((input) =>
      input.includes('maplibre-gl-style-spec'),
    )
    console.log(`${name} a map: ${spec.length} style-spec modules in the build`)
    rows.push({ name, startup: sizes([...startup]), later: sizes(later) })
    // The modules in the startup files that came from @hozo/maps.
    if (name === 'with') {
      const own = {}
      for (const file of startup) {
        for (const [input, { bytesInOutput }] of Object.entries(outputs[file].inputs)) {
          const from = relative(root, resolve(input)).replaceAll('\\', '/')
          if (from.startsWith('src/')) own[from] = bytesInOutput
        }
      }
      rows.at(-1).own = own
    }
  }
} finally {
  rmSync(out, { recursive: true, force: true })
}

for (const { name, startup, later, own } of rows) {
  console.log(`${name} a map`)
  console.log(
    `  at startup:  ${kb(startup.minified)} minified, ${kb(startup.gzip)} gzip, ${kb(startup.brotli)} brotli`,
  )
  console.log(
    `  when it mounts: ${kb(later.minified)} minified, ${kb(later.gzip)} gzip, ${kb(later.brotli)} brotli`,
  )
  if (own) {
    for (const [file, bytes] of Object.entries(own).sort((a, b) => b[1] - a[1])) {
      console.log(`    ${file}: ${kb(bytes)} minified`)
    }
  }
}
// The stylesheet the README has the app import; a bundler puts it in the
// startup CSS unless the app loads it with the map.
const css = sizes([join(root, 'node_modules/maplibre-gl/dist/maplibre-gl.css')])
console.log(
  `maplibre-gl.css: ${kb(css.minified)} minified, ${kb(css.gzip)} gzip, ${kb(css.brotli)} brotli`,
)
const [without, withMap] = rows
console.log(
  `the map adds at startup: ${kb(withMap.startup.minified - without.startup.minified)} minified, ${kb(withMap.startup.gzip - without.startup.gzip)} gzip`,
)
