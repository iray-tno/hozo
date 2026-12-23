// The app's own packages a Metro development bundle holds more than once.
//
// In a pnpm workspace a library can resolve its own copy of a peer the app
// also installs. For a package with state or native views that is not only
// weight: the second copy of `react-native-safe-area-context` could not
// register its view, `@hozo/engine` took the error for a missing package,
// and every safe-area class read zero (#2895).
//
// Only what the app installs: a package may well carry another version of
// something it uses inside, as Skia's reconciler does of `scheduler`.

import { readFileSync } from 'node:fs'

const manifest = new URL('../package.json', import.meta.url)
const installed = () => Object.keys(JSON.parse(readFileSync(manifest, 'utf8')).dependencies)

export function duplicatedPackages(bundle, names = installed()) {
  const copies = new Map()
  // Each module ends with its id, its dependencies and its path.
  for (const [, path] of bundle.matchAll(/^\},\d+,\[[^\]]*\],"([^"]+)"\);?\r?$/gm)) {
    const at = path.lastIndexOf('node_modules/')
    if (at === -1) continue
    const [scope, rest] = path.slice(at + 'node_modules/'.length).split('/')
    const name = scope.startsWith('@') ? `${scope}/${rest}` : scope
    copies.set(name, (copies.get(name) ?? new Set()).add(path.slice(0, at)))
  }
  if (copies.size === 0) throw new Error('no module paths in the bundle: is it a development one?')
  return names.filter((name) => copies.get(name)?.size > 1)
}
