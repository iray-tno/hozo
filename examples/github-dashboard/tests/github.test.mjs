import assert from 'node:assert/strict'
import test from 'node:test'
import {
  duration,
  jobs,
  jobsToTraceSpans,
  load,
  loadIssues,
  matchesQuery,
  parsePatch,
  pullFiles,
  pullReviews,
  reviewLabel,
  reviews,
  safeGithubUrl,
  summarizeFiles,
  summarizeReviews,
  validRepo,
} from '../src/github.ts'
import { defaults, restore } from '../src/preferences.ts'

test('preferences recover from malformed storage and never restore an unsafe repository', () => {
  for (const raw of [null, '{', 'null', '{"repo":"a/.."}']) assert.deepEqual(restore(raw), defaults)
  const value = { repo: 'a/b', owner: 'codex-1', failed: true }
  assert.deepEqual(restore(JSON.stringify(value)), value)
  assert.deepEqual(restore('{"repo":"a/b","owner":42,"failed":"false"}'), {
    ...defaults,
    repo: 'a/b',
  })
})

const pull = {
  number: 1,
  title: 'Fix',
  head: { sha: 'new' },
  labels: [{ name: 'bug' }, { name: 'taken:codex-1' }],
}
const run = { id: 1, workflow_id: 7, head_sha: 'new', conclusion: 'failure' }
test('issues exclude pull requests and use only named agent claims', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => [
      { ...pull, pull_request: {} },
      { ...pull, number: 2, labels: [{ name: 'bug' }, { name: 'taken:' }] },
      { ...pull, number: 3, labels: [{ name: 'taken:a' }, { name: 'taken:b' }] },
    ],
  }))
  const rows = await loadIssues('a/b', new AbortController().signal)
  assert.deepEqual(
    rows.map((row) => [row.number, row.status, row.owners]),
    [
      [2, 'Unclaimed', []],
      [3, 'Taken', ['a', 'b']],
    ],
  )
  assert.equal(request.mock.callCount(), 1)
})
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
  assert.deepEqual(
    a.runs.map((r) => r.id),
    [2],
  )
  assert.deepEqual(b.runs, [])
  assert.equal(b.status, 'Not seen')
  assert.equal(
    reviews([pull], [run, { ...run, workflow_id: 8, conclusion: null }])[0].status,
    'Failed',
  )
  assert.equal(reviews([pull], [{ ...run, conclusion: 'cancelled' }])[0].status, 'Other')
})

test('jobs read only the selected run and preserve truncation and pending times', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(
      url,
      'https://api.github.com/repos/a/b/actions/runs/42/jobs?filter=latest&per_page=100',
    )
    return { ok: true, json: async () => ({ jobs: [{ id: 5 }], total_count: 101 }) }
  })
  assert.deepEqual(await jobs('a/b', 42, new AbortController().signal), {
    items: [{ id: 5 }],
    total: 101,
  })
  const started_at = '2026-12-01T12:00:00Z'
  assert.equal(duration({ started_at, completed_at: '2026-12-01T12:01:07Z' }), '1m 7s')
  assert.equal(duration({ started_at, completed_at: null }), '')
})
test('Actions unavailable does not hide reviews or claim success', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.includes('actions/') ? { ok: false, status: 403 } : { ok: true, json: async () => [pull] },
  )
  assert.equal((await load('a/b', new AbortController().signal))[0].status, 'Unavailable')
})

test('search query matches pull request or issue number, title, label, and agent owner case-insensitively', () => {
  const row = {
    number: 3153,
    title: 'Align component counts',
    owners: ['agy-1'],
    tags: ['documentation'],
  }
  assert.ok(matchesQuery(row, ''))
  assert.ok(matchesQuery(row, '   '))
  assert.ok(matchesQuery(row, '#3153'))
  assert.ok(matchesQuery(row, '315'))
  assert.ok(matchesQuery(row, 'COMPONENT'))
  assert.ok(matchesQuery(row, 'AGY-1'))
  assert.ok(matchesQuery(row, 'DOC'))
  assert.ok(!matchesQuery(row, 'codex-1'))
  assert.ok(!matchesQuery(row, '#9999'))
})

test('parsePatch classifies hunks, insertions, deletions, and context lines', () => {
  assert.deepEqual(parsePatch(''), [])
  assert.deepEqual(
    parsePatch(
      '@@ -1,3 +1,3 @@\r\n keep\r\n-old line\r\n+new line\r\n\\ No newline at end of file',
    ),
    [
      { tokens: '@@ -1,3 +1,3 @@', mark: 'mark' },
      { tokens: 'keep' },
      { tokens: 'old line', mark: 'del' },
      { tokens: 'new line', mark: 'ins' },
      { tokens: '\\ No newline at end of file' },
    ],
  )
})

test('pullFiles fetches changed files, flags truncation, summarizes totals, and validates links', async (t) => {
  const sampleFiles = [
    {
      filename: 'src/App.tsx',
      status: 'modified',
      additions: 12,
      deletions: 4,
      changes: 16,
      patch: '@@ -1 +1 @@\n-old\n+new',
      blob_url: 'https://github.com/a/b/blob/abc/src/App.tsx',
    },
    {
      filename: 'assets/logo.png',
      status: 'added',
      additions: 0,
      deletions: 0,
      changes: 0,
      blob_url: 'javascript:alert(1)',
    },
  ]
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://api.github.com/repos/a/b/pulls/12/files?per_page=100')
    return { ok: true, json: async () => sampleFiles }
  })
  const result = await pullFiles('a/b', 12, new AbortController().signal)
  assert.equal(result.truncated, false)
  assert.deepEqual(summarizeFiles(result.items), { count: 2, additions: 12, deletions: 4 })
  assert.equal(
    safeGithubUrl(result.items[0].blob_url, 'https://github.com/a/b/pull/12/files'),
    'https://github.com/a/b/blob/abc/src/App.tsx',
  )
  assert.equal(
    safeGithubUrl(result.items[1].blob_url, 'https://github.com/a/b/pull/12/files'),
    'https://github.com/a/b/pull/12/files',
  )
})

test('pullReviews summarizes latest decision per reviewer without losing earlier approvals to comments', async (t) => {
  const sampleReviews = [
    {
      id: 1,
      user: { login: 'alice' },
      state: 'CHANGES_REQUESTED',
      body: 'Please add tests.',
      html_url: 'https://github.com/a/b/pull/12#pullrequestreview-1',
    },
    {
      id: 2,
      user: { login: 'alice' },
      state: 'APPROVED',
      body: 'Looks good now.',
      html_url: 'https://github.com/a/b/pull/12#pullrequestreview-2',
    },
    {
      id: 3,
      user: { login: 'alice' },
      state: 'COMMENTED',
      body: 'One tiny nit.',
      html_url: 'https://github.com/a/b/pull/12#pullrequestreview-3',
    },
    {
      id: 4,
      user: { login: 'bob' },
      state: 'COMMENTED',
      body: '',
      html_url: 'https://github.com/a/b/pull/12#pullrequestreview-4',
    },
  ]
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://api.github.com/repos/a/b/pulls/12/reviews?per_page=100')
    return { ok: true, json: async () => sampleReviews }
  })
  const result = await pullReviews('a/b', 12, new AbortController().signal)
  assert.equal(result.truncated, false)
  assert.deepEqual(
    result.items.map(({ author, state, body }) => ({ author, state: reviewLabel(state), body })),
    [
      { author: 'alice', state: 'Approved', body: 'One tiny nit.' },
      { author: 'bob', state: 'Commented', body: '' },
    ],
  )
  assert.deepEqual(summarizeReviews([]), [])
})

test('jobsToTraceSpans maps timed jobs to TraceWaterfall spans and skips untimed queued jobs', () => {
  const nowMs = Date.parse('2026-12-01T12:02:00Z')
  const spans = jobsToTraceSpans(
    [
      {
        id: 1,
        name: 'lint',
        status: 'completed',
        conclusion: 'success',
        started_at: '2026-12-01T12:00:00Z',
        completed_at: '2026-12-01T12:00:30Z',
      },
      {
        id: 2,
        name: 'browser',
        status: 'completed',
        conclusion: 'failure',
        started_at: '2026-12-01T12:00:10Z',
        completed_at: '2026-12-01T12:01:17Z',
      },
      {
        id: 3,
        name: 'ios',
        status: 'in_progress',
        conclusion: null,
        started_at: '2026-12-01T12:01:00Z',
        completed_at: null,
      },
      {
        id: 4,
        name: 'queued',
        status: 'queued',
        conclusion: null,
        started_at: null,
        completed_at: null,
      },
    ],
    nowMs,
  )
  assert.deepEqual(
    spans.map(({ id, label, durationMs, status, detail }) => ({
      id,
      label,
      durationMs,
      status,
      detail,
    })),
    [
      { id: '1', label: 'lint', durationMs: 30_000, status: 'ok', detail: 'success' },
      { id: '2', label: 'browser', durationMs: 67_000, status: 'error', detail: 'failure' },
      { id: '3', label: 'ios', durationMs: 60_000, status: 'running', detail: 'in_progress' },
    ],
  )
})
