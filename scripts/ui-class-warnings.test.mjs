// @hozo/ui compiles with no class warnings, on either backend (#2509).
//
// It ships source, so every app compiles it, and every warning in it was a
// line in every maintainer's build: 57 of them, none about anything a
// maintainer could change. They were three compiler faults and a handful of
// shapes in the package's own files; this keeps the count where those fixes
// left it, at zero.
//
// In `test:publishing`, which turbo does not cache, so a change to the
// package's source is always checked here.
import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { run } from '../packages/cli/src/index.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// The class codes: what a class prop the build cannot read is reported as.
// A component handing on its own class prop is `info` and not printed, so
// only the louder severities count here.
const CLASS_CODES = new Set([
  'DYNAMIC_CLASS_NAME_NOT_RESOLVED',
  'CLASS_NAME_ASSEMBLED',
  'CLASS_NAME_PASSED_THROUGH',
  'FLEX_DIRECTION_UNSAID',
  'TAILWIND_ORDER_AS_WRITTEN',
])

test('@hozo/ui compiles with no class warnings', async () => {
  let out = ''
  await run(['dry-fit', path.join(root, 'packages/ui/src'), '--format', 'json'], {
    stdout: { write: (chunk) => (out += chunk) },
    stderr: { write: () => {} },
  })
  const { findings } = JSON.parse(out)
  // The audit has to have looked: every component hands on its className.
  assert.ok(
    findings.some((finding) => finding.code === 'CLASS_NAME_PASSED_THROUGH'),
    'the audit read @hozo/ui',
  )
  const loud = findings
    .filter((finding) => CLASS_CODES.has(finding.code) && finding.severity !== 'info')
    .map(
      (finding) =>
        `${finding.backend} ${path.relative(root, finding.file)}:${finding.location?.line} ${finding.code}`,
    )
  assert.deepEqual(loud, [])
})
