import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PACKAGE_NAMES, packageNameFor, tarballSlugFor } from './package-metadata.mjs'
import { tarballIdentity, unpublishedTarballs } from './skip-published.mjs'

test('every public package is read back from the tarball name pack-npm gives it', () => {
  for (const name of PACKAGE_NAMES) {
    assert.deepEqual(tarballIdentity(`artifacts/npm/${tarballSlugFor(name)}-0.8.0.tgz`), {
      name: packageNameFor(name),
      version: '0.8.0',
    })
  }
  assert.throws(() => tarballIdentity('artifacts/npm/order.txt'), /not a tarball/)
})

test('only an exact version already on npm is left out, and the order is kept', async () => {
  const asked = []
  const lines = []
  const rest = await unpublishedTarballs(
    ['a/hozo-engine-0.8.0.tgz', 'a/hozo-maps-0.8.0.tgz', 'a/hozo-nitro-ui-0.8.0.tgz'],
    {
      fetch: async (url) => {
        asked.push(url)
        return { ok: url.includes('maps'), status: url.includes('maps') ? 200 : 404 }
      },
      log: (line) => lines.push(line),
    },
  )
  assert.deepEqual(rest, ['a/hozo-engine-0.8.0.tgz', 'a/hozo-nitro-ui-0.8.0.tgz'])
  assert.deepEqual(lines, ['@hozo/maps@0.8.0 is already on npm, skipped'])
  assert.equal(asked[2], 'https://registry.npmjs.org/@hozo%2Fnitro-ui/0.8.0')
})

test('a registry that does not answer stops the release', async () => {
  await assert.rejects(
    unpublishedTarballs(['a/hozo-maps-0.8.0.tgz'], {
      fetch: async () => ({ ok: false, status: 503 }),
    }),
    /failed with 503/,
  )
})
