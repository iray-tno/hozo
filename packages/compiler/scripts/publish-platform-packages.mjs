// Publishes the platform packages in `artifacts/`, skipping any version the
// registry already has.
//
//   node scripts/publish-platform-packages.mjs [--artifacts <dir>] [--dry-run]
//
// A new platform package has to exist on npm before its Trusted Publisher
// can be configured. So it is first published by `bootstrap-publish`, at the
// release version and from the commit being tagged (see CONTRIBUTING.md,
// "Publishing"). The tag then builds the same version again. npm refuses to
// overwrite a version, and without this check the release would stop at that
// package, with half the platforms uploaded and `@hozo/compiler` not
// published at all.
//
// Only an exact name@version is skipped, and the log says so. Anything else
// the registry answers (an outage, a refusal) fails the release as before.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Whether the registry already has this exact version.
 *
 * @param {string} name
 * @param {string} version
 * @param {typeof fetch} [fetchEntry]
 */
export async function isPublished(name, version, fetchEntry = fetch) {
  const url = `https://registry.npmjs.org/${name.replace('/', '%2F')}/${encodeURIComponent(version)}`
  const response = await fetchEntry(url, {
    headers: { accept: 'application/json', 'user-agent': 'hozo-release' },
  })
  if (response.status === 404) return false
  if (!response.ok)
    throw new Error(`registry lookup for ${name}@${version} failed with ${response.status}`)
  return true
}

/**
 * The package directories in `artifacts`, each with its manifest, in name order.
 *
 * @param {string} artifacts
 */
export function platformPackages(artifacts) {
  return readdirSync(artifacts, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(artifacts, entry.name))
    .filter((dir) => existsSync(path.join(dir, 'package.json')))
    .map((dir) => ({
      dir,
      manifest: JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')),
    }))
    .sort((a, b) => (a.manifest.name < b.manifest.name ? -1 : 1))
}

/**
 * Publishes each package the registry does not have yet.
 *
 * @param {{ dir: string, manifest: { name: string, version: string } }[]} packages
 * @param {{ fetch?: typeof fetch, publish?: (dir: string) => void, log?: (line: string) => void }} [options]
 */
export async function publishNew(packages, options = {}) {
  const log = options.log ?? console.log
  const publish =
    options.publish ??
    ((dir) =>
      execFileSync('npm', ['publish', dir, '--access', 'public', '--provenance'], {
        stdio: 'inherit',
        shell: process.platform === 'win32',
      }))
  const published = []
  const skipped = []
  for (const { dir, manifest } of packages) {
    const id = `${manifest.name}@${manifest.version}`
    if (await isPublished(manifest.name, manifest.version, options.fetch)) {
      log(`${id} is already on npm, skipped`)
      skipped.push(id)
      continue
    }
    publish(dir)
    published.push(id)
  }
  return { published, skipped }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--artifacts')
  const here = path.dirname(fileURLToPath(import.meta.url))
  const artifacts = path.resolve(
    at === -1 ? path.join(here, '..', '..', '..', 'artifacts') : process.argv[at + 1],
  )
  const dryRun = process.argv.includes('--dry-run')
  const { published, skipped } = await publishNew(platformPackages(artifacts), {
    publish: dryRun ? (dir) => console.log(`would publish ${dir}`) : undefined,
  })
  console.log(
    `${published.length} ${dryRun ? 'to publish' : 'published'}, ${skipped.length} already on npm`,
  )
}
