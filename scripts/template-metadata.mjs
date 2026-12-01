// Writes the `@hozo/*` versions in `templates/*/package.json`.
//
//   node scripts/template-metadata.mjs           # write
//   node scripts/template-metadata.mjs --check   # verify, exit 1 on drift
//
// A template is opened from GitHub (StackBlitz, `degit`) and installs from
// npm, so it names published versions rather than `workspace:*`, and sits
// outside the pnpm workspace. That leaves nothing to move those versions at
// a release, so `pnpm run version` runs this: every `@hozo/*` dependency
// becomes `^<release version>`. Other dependencies are the template's own.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { VERSION } from './package-metadata.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const TEMPLATES_DIR = path.join(root, 'templates')

export function templateNames(dir = TEMPLATES_DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

/**
 * What StackBlitz runs after its own install. Its installer skips
 * `@hozo/compiler`'s `cpu: wasm32` optional dependency (it installs the
 * linux-x64 packages, which a WebContainer cannot load), so this installs
 * the WASI build by hand. The template cannot simply depend on it: npm
 * refuses a direct dependency whose `cpu` does not match, with EBADPLATFORM,
 * which would break `npm install` everywhere else. `--force` is what lets
 * npm install it on a host that reports x64; `--no-save` keeps the
 * manifest as it is. Exact version, so it matches `@hozo/compiler`.
 */
export function stackblitzStartCommand(version = VERSION) {
  return `npm install --no-save --force @hozo/compiler-wasm32-wasi@${version} && npm run dev`
}

const WASI_INSTALL = /@hozo\/compiler-wasm32-wasi@\S+/

/** The manifest with every `@hozo/*` dependency at `^version`. */
export function withHozoVersions(manifest, version = VERSION) {
  const next = structuredClone(manifest)
  for (const field of ['dependencies', 'devDependencies']) {
    for (const name of Object.keys(next[field] ?? {})) {
      if (name.startsWith('@hozo/')) next[field][name] = `^${version}`
    }
  }
  if (next.stackblitz) {
    // Only the version moves when a command already installs the WASI
    // build: what follows it is the template's, such as Next.js's
    // `-- --webpack`, since Turbopack has no WebAssembly build.
    const current = next.stackblitz.startCommand ?? ''
    next.stackblitz.startCommand = WASI_INSTALL.test(current)
      ? current.replace(WASI_INSTALL, `@hozo/compiler-wasm32-wasi@${version}`)
      : stackblitzStartCommand(version)
  }
  return next
}

export function applyTemplateMetadata(name, dir = TEMPLATES_DIR) {
  const file = path.join(dir, name, 'package.json')
  const current = readFileSync(file, 'utf8')
  const text = `${JSON.stringify(withHozoVersions(JSON.parse(current)), null, 2)}\n`
  return { file, current, text }
}

if (import.meta.filename === process.argv[1]) {
  const check = process.argv.includes('--check')
  let drifted = 0
  for (const name of templateNames()) {
    const { file, current, text } = applyTemplateMetadata(name)
    if (current === text) continue
    if (check) {
      console.error(`drift: templates/${name}/package.json`)
      drifted += 1
    } else {
      writeFileSync(file, text)
    }
  }
  if (check && drifted > 0) {
    console.error(`\nRun: node scripts/template-metadata.mjs`)
    process.exit(1)
  }
  console.log(check ? 'template versions up to date' : `templates on ^${VERSION}`)
}
