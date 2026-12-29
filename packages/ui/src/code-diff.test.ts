import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { CodeDiff, diffTextLines, parseUnifiedDiff, splitHunkRows, summarizeDiff } from './index.ts'

const SAMPLE_PATCH = [
  'diff --git a/src/config.ts b/src/config.ts',
  '--- a/src/config.ts',
  '+++ b/src/config.ts',
  '@@ -10,4 +10,5 @@ export const config = {',
  '   host: "localhost",',
  '-  port: 3000,',
  '+  port: 8080,',
  '+  tls: true,',
  '   retries: 3,',
  '@@ -30,3 +31,3 @@ export function timeout() {',
  '-  return 5000',
  '+  return 10000',
  ' }',
].join('\n')

test('parseUnifiedDiff tracks dual line numbers across multiple hunks', () => {
  const hunks = parseUnifiedDiff(SAMPLE_PATCH)
  assert.equal(hunks.length, 2)
  assert.equal(hunks[0]?.oldStart, 10)
  assert.equal(hunks[0]?.newStart, 10)
  assert.deepEqual(
    hunks[0]?.lines.map((line) => [line.kind, line.oldLine, line.newLine, line.text]),
    [
      ['context', 10, 10, '  host: "localhost",'],
      ['del', 11, null, '  port: 3000,'],
      ['add', null, 11, '  port: 8080,'],
      ['add', null, 12, '  tls: true,'],
      ['context', 12, 13, '  retries: 3,'],
    ],
  )
  assert.deepEqual(summarizeDiff(hunks), { additions: 3, deletions: 2, hunks: 2 })
})

test('parseUnifiedDiff wraps bare patch lines without hunk headers', () => {
  const hunks = parseUnifiedDiff(' a\n-b\n+c\n\\ No newline at end of file\n')
  assert.equal(hunks.length, 1)
  assert.equal(hunks[0]?.header, '@@ -1,2 +1,2 @@')
  assert.deepEqual(summarizeDiff(hunks), { additions: 1, deletions: 1, hunks: 1 })
})

test('diffTextLines computes minimal hunks with context lines', () => {
  const oldText = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].join('\n')
  const newText = ['a', 'b', 'C', 'd', 'e', 'f', 'g', 'h', 'I', 'j'].join('\n')
  const hunks = diffTextLines(oldText, newText, { contextLines: 1 })
  assert.equal(hunks.length, 2)
  assert.equal(hunks[0]?.oldStart, 2)
  assert.equal(hunks[1]?.oldStart, 8)
  assert.deepEqual(summarizeDiff(hunks), { additions: 2, deletions: 2, hunks: 2 })
  assert.deepEqual(diffTextLines('same\nline', 'same\nline'), [])
})

test('splitHunkRows pairs adjacent deletions and insertions side by side', () => {
  const [first] = parseUnifiedDiff(SAMPLE_PATCH)
  assert.ok(first)
  const rows = splitHunkRows(first)
  assert.equal(rows.length, 4)
  assert.equal(rows[0]?.left?.kind, 'context')
  assert.equal(rows[0]?.right?.kind, 'context')
  assert.equal(rows[1]?.left?.kind, 'del')
  assert.equal(rows[1]?.right?.kind, 'add')
  assert.equal(rows[2]?.left, null)
  assert.equal(rows[2]?.right?.kind, 'add')
  assert.equal(rows[3]?.left?.kind, 'context')
})

test('CodeDiff renders unified and split views with accessible controls and summary badges', () => {
  const unifiedHtml = renderToStaticMarkup(
    createElement(CodeDiff, {
      title: 'src/config.ts',
      patch: SAMPLE_PATCH,
      className: 'CUSTOM_DIFF',
    }),
  )
  assert.match(unifiedHtml, /aria-label="Diff for src\/config\.ts"/)
  assert.match(unifiedHtml, /\bCUSTOM_DIFF\b/)
  assert.match(unifiedHtml, /\+3/)
  assert.match(unifiedHtml, /-2/)
  assert.match(unifiedHtml, /2 hunks/)
  assert.match(unifiedHtml, /Prev hunk/)
  assert.match(unifiedHtml, /Next hunk/)
  assert.match(unifiedHtml, /Unified/)
  assert.match(unifiedHtml, /Split/)
  assert.match(unifiedHtml, /bg-hozo-code-insert-bg/)
  assert.match(unifiedHtml, /bg-hozo-code-delete-bg/)

  const splitHtml = renderToStaticMarkup(
    createElement(CodeDiff, {
      title: 'src/config.ts',
      oldText: 'const a = 1\nconst b = 2',
      newText: 'const a = 1\nconst b = 3',
      defaultView: 'split',
    }),
  )
  assert.match(splitHtml, /const b = 2/)
  assert.match(splitHtml, /const b = 3/)
  assert.match(splitHtml, /aria-pressed="true"[^>]*>Split</)
})

test('CodeDiff renders emptyMessage when inputs have no differences', () => {
  const html = renderToStaticMarkup(
    createElement(CodeDiff, {
      oldText: 'unchanged',
      newText: 'unchanged',
      emptyMessage: 'Files match.',
    }),
  )
  assert.match(html, /Files match\./)
})
