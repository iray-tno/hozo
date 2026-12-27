// Copies root `templates/*` into `packages/create-hozo/templates/` so the
// published npm tarball is self-contained and works offline.
//
// `.gitignore` is stored as `_gitignore` inside the package directory because
// `npm pack` drops or rewrites `.gitignore` files; `create-hozo` restores
// `.gitignore` when scaffolding a project.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(packageRoot, '..', '..')
const sourceRoot = path.join(repoRoot, 'templates')
const targetRoot = path.join(packageRoot, 'templates')

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  '.expo',
  '.output',
  '.turbo',
  '.hozo',
  '.git',
])

function copyTree(fromDir, toDir) {
  mkdirSync(toDir, { recursive: true })
  for (const entry of readdirSync(fromDir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      copyTree(path.join(fromDir, entry.name), path.join(toDir, entry.name))
      continue
    }
    if (entry.name.endsWith('.hozo.css')) continue
    const outName = entry.name === '.gitignore' ? '_gitignore' : entry.name
    copyFileSync(path.join(fromDir, entry.name), path.join(toDir, outName))
  }
}

export function syncTemplates(from = sourceRoot, to = targetRoot) {
  if (!existsSync(from)) {
    throw new Error(`templates source directory not found: ${from}`)
  }
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  const names = readdirSync(from, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  for (const name of names) {
    copyTree(path.join(from, name), path.join(to, name))
  }
  return names
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const names = syncTemplates()
  console.log(`synced ${names.length} templates into packages/create-hozo/templates`)
}
