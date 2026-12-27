// The Packages page is written by hand, so a new package could be published
// without a row. This fails when a public package under `packages/` is
// missing from it, or when the page names one that does not exist.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const page = readFileSync(
  path.join(root, 'apps/landing/src/content/docs/docs/reference/packages.md'),
  'utf8',
)

const published = readdirSync(path.join(root, 'packages'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((entry) => {
    try {
      const manifest = JSON.parse(
        readFileSync(path.join(root, 'packages', entry.name, 'package.json'), 'utf8'),
      )
      return manifest.private ? [] : [manifest.name]
    } catch {
      return []
    }
  })
  .sort()

const listed = [...page.matchAll(/^\| `((?:@hozo\/)?[a-z0-9-]+)` \|/gm)]
  .map((match) => match[1])
  .sort()

test('the Packages page has one row for every published package', () => {
  assert.deepEqual(listed, published)
})
