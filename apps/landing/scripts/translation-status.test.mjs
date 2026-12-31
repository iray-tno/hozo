import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { recordReviews, report, translationStatus } from './translation-status.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'hozo-translations-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const write = (file, text) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), text)
  }
  const scan = (reviewed = {}) => translationStatus(dir, ['ja', 'fr'], reviewed)
  return { dir, write, scan }
}

test('review is per language and per page, even when the translation is edited', (t) => {
  const { write, scan } = fixture(t)
  const ja = 'ja/docs/guides/demo.md'
  const fr = 'fr/docs/guides/demo.mdx'
  write('docs/guides/demo.mdx', 'original\r\n')
  write(ja, '例')
  write(fr, 'exemple')
  const reviewed = recordReviews(scan(), {}, [ja, fr])
  const statuses = (baseline) => scan(baseline).map((row) => row.status)
  write('docs/guides/demo.mdx', 'original\n')
  assert.deepEqual(statuses(reviewed), ['current', 'current'])
  write('docs/guides/demo.mdx', 'changed')
  write(ja, '例の修正')
  assert.deepEqual(statuses(reviewed), ['stale', 'stale'])
  const next = recordReviews(scan(reviewed), reviewed, [ja])
  assert.deepEqual(statuses(next), ['current', 'stale'])
  assert.equal(next[fr], reviewed[fr])
})

test('new translations, untranslated pages and removed sources stay distinct', (t) => {
  const { dir, write, scan } = fixture(t)
  write('docs/index.md', 'home')
  write('ja/docs/index.md', 'ホーム')
  assert.deepEqual(
    scan().map((row) => row.status),
    ['untracked', 'missing'],
  )
  assert.throws(() => recordReviews(scan(), {}, ['fr/docs/index.md']))
  assert.throws(() => recordReviews(scan(), {}, ['../../elsewhere']))
  rmSync(join(dir, 'docs/index.md'))
  assert.deepEqual(
    scan().map((row) => row.status),
    ['source removed'],
  )
  assert.throws(() => recordReviews(scan(), {}, ['ja/docs/index.md']))
})

test('CI annotates stale pages and summarizes fallback counts without listing every gap', (t) => {
  const { write, scan } = fixture(t)
  write('docs/intro.md', 'hello')
  write('ja/docs/intro.md', 'こんにちは')
  const reviewed = recordReviews(scan(), {}, ['ja/docs/intro.md'])
  write('docs/intro.md', 'welcome')
  const rows = scan(reviewed)
  const locales = ['ja', 'fr']
  const { lines, summary } = report(rows, locales, false, true)
  assert.ok(
    lines.includes(
      '::warning file=apps/landing/src/content/docs/ja/docs/intro.md::Translation stale — ja/docs/intro.md',
    ),
  )
  assert.match(summary, /stale — `ja\/docs\/intro.md`/)
  assert.match(summary, /fr — 0 current, 1 missing, 0 need review/)
  assert.ok(!summary.includes('fr/docs/intro.md'))
  assert.ok(report(rows, locales, true, false).lines.includes('missing: fr/docs/intro.md'))
})
