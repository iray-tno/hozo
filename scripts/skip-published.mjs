// Takes the packages npm already has out of the list `pack-npm.mjs` wrote, so
// the release publishes only the rest.
//
//   node scripts/skip-published.mjs [artifacts/npm/order.txt]
//
// A new package has to exist on npm before its Trusted Publisher can be
// configured, so `bootstrap-publish` uploads it first, at the release version.
// npm refuses to overwrite a version, and the release would stop there with
// the packages after it not published. The platform packages have had the same
// check since they first needed it (publish-platform-packages.mjs).
//
// It also lets a release that failed partway be run again.

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { isPublished } from '../packages/compiler/scripts/publish-platform-packages.mjs'
import { PACKAGE_NAMES, packageNameFor, tarballSlugFor } from './package-metadata.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SLUG_TO_PACKAGE = new Map(
  PACKAGE_NAMES.map((dir) => [tarballSlugFor(dir), packageNameFor(dir)]),
)

/**
 * The package and version a tarball from `pack-npm.mjs` holds.
 *
 * @param {string} tarball
 */
export function tarballIdentity(tarball) {
  const match = /(?:^|\/)([a-z0-9-]+?)-(\d+\.\d+\.\d+(?:-[\w.]+)?)\.tgz$/.exec(tarball)
  if (!match) throw new Error(`${tarball} is not a tarball pack-npm.mjs names`)
  const [, slug, version] = match
  const known = SLUG_TO_PACKAGE.get(slug)
  if (known) return { name: known, version }
  if (slug.startsWith('hozo-')) {
    return { name: `@hozo/${slug.slice('hozo-'.length)}`, version }
  }
  throw new Error(`${tarball} is not a tarball pack-npm.mjs names`)
}

/**
 * The tarballs whose exact version is not on npm, in the order given.
 *
 * @param {string[]} tarballs
 * @param {{ fetch?: typeof fetch, log?: (line: string) => void }} [options]
 */
export async function unpublishedTarballs(tarballs, options = {}) {
  const log = options.log ?? console.log
  const rest = []
  for (const tarball of tarballs) {
    const { name, version } = tarballIdentity(tarball)
    if (await isPublished(name, version, options.fetch)) {
      log(`${name}@${version} is already on npm, skipped`)
    } else {
      rest.push(tarball)
    }
  }
  return rest
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const order = path.resolve(process.argv[2] ?? path.join(root, 'artifacts', 'npm', 'order.txt'))
  const tarballs = readFileSync(order, 'utf8').split(/\r?\n/).filter(Boolean)
  const rest = await unpublishedTarballs(tarballs)
  writeFileSync(order, rest.map((tarball) => `${tarball}\n`).join(''))
  console.log(`${rest.length} to publish, ${tarballs.length - rest.length} already on npm`)
}
