import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Copy only authored inputs. Never give an isolated consumer a workspace
// node_modules, stale Metro cache, build output or local environment files.
export function copyDashboard(destination) {
  const root = fileURLToPath(new URL('../examples/github-dashboard/', import.meta.url))
  for (const entry of [
    'package.json',
    'tsconfig.json',
    'app.json',
    'app.config.js',
    'metro.config.js',
    'index.js',
    'src',
    'tests',
  ]) {
    cpSync(path.join(root, entry), path.join(destination, entry), { recursive: true })
  }
  // The Native smoke runs in the workspace only, and its tests are not copied.
  const file = path.join(destination, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  delete manifest.scripts['test:native-smoke']
  delete manifest.scripts['test:native-smoke:ios']
  for (const name of ['petasos', 'e2e', '@e2e-dev/core']) delete manifest.devDependencies[name]
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const destination = process.argv[2]
  copyDashboard(destination)
  const file = path.join(destination, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  for (const section of [manifest.dependencies, manifest.devDependencies]) {
    for (const name of Object.keys(section)) {
      if (name.startsWith('@hozo/')) section[name] = 'latest'
    }
  }
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  // pnpm passes over a version published within the last day, so right after a
  // release `latest` would install the one before it. The wait still applies to
  // everybody else's packages.
  writeFileSync(
    path.join(destination, 'pnpm-workspace.yaml'),
    "minimumReleaseAgeExclude:\n  - '@hozo/*'\n",
  )
}
