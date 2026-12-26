import assert from 'node:assert/strict'
import test from 'node:test'
import { load, reviews, validRepo } from '../src/github.ts'

const pull = {
  number: 1,
  title: 'Fix',
  head: { sha: 'new' },
  labels: [{ name: 'bug' }, { name: 'taken:codex-1' }],
}
const run = { id: 1, workflow_id: 7, head_sha: 'new', conclusion: 'failure' }
test('repository form only accepts owner/name, not arbitrary URLs or paths', () => {
  assert.ok(validRepo('iray-tno/hozo'))
  for (const repo of ['https://github.com/a/b', 'a/..', 'a/b?foo', 'a/b/c', ''])
    assert.ok(!validRepo(repo))
})
test('only the latest run per workflow for this head counts', () => {
  const [a, b] = reviews(
    [pull, { ...pull, number: 2, head: { sha: 'other' } }],
    [{ ...run, id: 2, conclusion: 'success' }, run, { ...run, id: 3, head_sha: 'old' }],
  )
  assert.deepEqual(a.owners, ['codex-1'])
  assert.equal(a.status, 'Passed')
  assert.equal(b.status, 'Not seen')
  assert.equal(
    reviews([pull], [run, { ...run, workflow_id: 8, conclusion: null }])[0].status,
    'Failed',
  )
  assert.equal(reviews([pull], [{ ...run, conclusion: 'cancelled' }])[0].status, 'Other')
})
test('Actions unavailable does not hide reviews or claim success', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.includes('actions/') ? { ok: false, status: 403 } : { ok: true, json: async () => [pull] },
  )
  assert.equal((await load('a/b', new AbortController().signal))[0].status, 'Unavailable')
})
