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

/** The manifest with every `@hozo/*` dependency at `^version`. */
export function withHozoVersions(manifest, version = VERSION) {
  const next = structuredClone(manifest)
  for (const field of ['dependencies', 'devDependencies']) {
    for (const name of Object.keys(next[field] ?? {})) {
      if (name.startsWith('@hozo/')) next[field][name] = `^${version}`
    }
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
