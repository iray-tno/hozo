// MapLibre's worker, emitted and handed to `@hozo/maps` (#2656).
//
// `maplibre-gl` finds its worker script as a file beside its own module, by a
// URL it builds at run time, so a bundler never sees the reference. A Vite
// build moved `maplibre-gl` into a hashed chunk under `assets/` and left the
// worker behind; the request for it fell through to the HTML fallback, the
// worker never started, and every map drew its background and nothing else.
//
// `@hozo/maps` reads the worker's URL from a module of its own,
// `web/worker-url`, which says `undefined` unless a plugin replaces it. This
// replaces it with an import of the worker file as `?url`: Vite then emits the
// file and returns where it put it, in a build and while serving alike.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

const WORKER = 'maplibre-gl/dist/maplibre-gl-worker.mjs'
const PLACEHOLDER = /[\\/]web[\\/]worker-url\.[jt]s$/

const owners = new Map<string, boolean>()

/** Whether `id` is `@hozo/maps`'s placeholder, rather than a file of the same name. */
export function isWorkerUrlPlaceholder(id: string): boolean {
  const file = id.split('?')[0] as string
  if (!PLACEHOLDER.test(file)) return false
  // `<package>/dist/web/worker-url.js`, or `src/web/worker-url.ts` for a
  // workspace that resolves the package to its source.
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

export function maplibreWorker(): Plugin {
  let config: ResolvedConfig | undefined
  return {
    name: 'hozo:maplibre-worker',
    enforce: 'pre',

    config() {
      return {
        optimizeDeps: {
          rolldownOptions: {
            // An installed `@hozo/maps` is pre-bundled while serving, and the
            // optimizer runs none of this plugin's other hooks; it cannot
            // read `?url` either. The worker is then served from where it
            // lies, which the dev server allows for anything it resolved.
            plugins: [
              {
                name: 'hozo:maplibre-worker-optimized',
                load(id: string) {
                  if (!isWorkerUrlPlaceholder(id)) return null
                  const worker = createRequire(id).resolve(WORKER)
                  const served = `${config?.base ?? '/'}@fs/${worker.replace(/\\/g, '/').replace(/^\//, '')}`
                  return `export const workerUrl = ${JSON.stringify(served)}\n`
                },
              },
            ],
          },
        },
      }
    },

    configResolved(resolved) {
      config = resolved
    },

    load(id) {
      if (!isWorkerUrlPlaceholder(id)) return null
      return `import workerUrl from '${WORKER}?url'\nexport { workerUrl }\n`
    },
  }
}
