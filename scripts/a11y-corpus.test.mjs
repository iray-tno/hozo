import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeA11y } from './a11y-corpus.mjs'

const lowered = { status: 'completed', semanticComponents: 2 }
const empty = { status: 'completed', semanticComponents: 0 }
const report = {
  corpus: { name: 'example', dirty: false, commit: 'abc', sourceSha256: 'def' },
  lowering: { parseOrCompileFailures: 1 },
  files: [
    { file: 'shared.tsx', targets: { web: lowered, native: empty } },
    { file: 'only.web.tsx', targets: { web: empty } },
    { file: 'bad.ios.tsx', targets: { native: { ...lowered, status: 'failed' } } },
  ],
  findings: [
    { backend: 'web', file: 'shared.tsx', code: 'ARIA_INVALID_VALUE' },
    { backend: 'web', file: 'shared.tsx', code: 'ARIA_INVALID_VALUE' },
    { backend: 'native', file: 'shared.tsx', code: 'A11Y_DUPLICATE_ID' },
    { backend: 'native', file: 'shared.tsx', code: 'RN_COMPAT_NOT_INSTALLED' },
  ],
}

test('counts platform selection, failures, empty output and repeated findings independently', () => {
  const result = summarizeA11y(report)
  assert.equal(result.files, 3)
  assert.equal(result.parseOrCompileFailures, 1)
  assert.deepEqual(result.web, {
    selected: 2,
    lowered: 1,
    withoutComponents: 1,
    failed: 0,
    findings: 2,
    affectedFiles: 1,
    byCode: { ARIA_INVALID_VALUE: 2 },
  })
  assert.deepEqual(result.native, {
    selected: 2,
    lowered: 0,
    withoutComponents: 1,
    failed: 1,
    findings: 1,
    affectedFiles: 1,
    byCode: { A11Y_DUPLICATE_ID: 1 },
  })
})

test('an empty or unverified checkout cannot supply a baseline', () => {
  assert.throws(() => summarizeA11y({ ...report, files: [] }), /empty source selection/)
  for (const dirty of [true, null]) {
    const corpus = { ...report.corpus, dirty }
    assert.throws(() => summarizeA11y({ ...report, corpus }), /clean, pinned checkout/)
  }
})
