// The rules that get MapLibre's worker emitted and its URL to `@hozo/maps`
// (#2656). The loader they name, `maplibre-worker-loader.cjs`, says why.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const loader = createRequire(import.meta.url).resolve('../maplibre-worker-loader.cjs')

const PLACEHOLDER = /[\\/]web[\\/]worker-url\.js$/
const WORKER = /[\\/]maplibre-gl-worker\.mjs$/

/** For `config.module.rules` under `next build --webpack`. */
export const maplibreWorkerWebpackRules = [
  { test: PLACEHOLDER, use: [{ loader }] },
  { test: WORKER, type: 'asset/resource' },
]

/**
 * For `turbopack.rules`, or none where Turbopack cannot take them.
 *
 * A rule's `type` arrived in Next 16.2; an older Next would refuse the
 * config that carries it. There the map keeps MapLibre's own lookup, and an
 * app has to call `setWorkerUrl` itself.
 */
export function maplibreWorkerTurbopackRules(root: string): Record<string, unknown> {
  if (!supportsRuleType(root)) return {}
  return {
    'worker-url.js': { loaders: [{ loader }] },
    'maplibre-gl-worker.mjs': { type: 'asset' },
  }
}

function supportsRuleType(root: string): boolean {
  try {
    const manifest = createRequire(`${root}/package.json`).resolve('next/package.json')
    const [major = 0, minor = 0] = String(JSON.parse(readFileSync(manifest, 'utf8')).version)
      .split('.')
      .map(Number)
    return major > 16 || (major === 16 && minor >= 2)
  } catch {
    return false
  }
}
