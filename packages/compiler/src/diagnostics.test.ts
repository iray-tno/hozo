import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'

import {
  diagnosticUrl,
  formatDiagnostic,
  hiddenWarningsSummary,
  isInstalledPackage,
  reportDiagnostics,
  SHOW_INSTALLED_WARNINGS,
} from './diagnostics.ts'

const warning = {
  code: 'DYNAMIC_CLASS_NAME_NOT_RESOLVED',
  message: 'unreadable',
  severity: 'warning' as const,
  line: 1,
  column: 1,
}
const error = {
  code: 'WEB_ONLY_PROPERTY_ON_NATIVE',
  message: 'no such style',
  severity: 'error' as const,
  line: 2,
  column: 3,
}

test('warnings go to the caller, and the first of a code says where it is explained', () => {
  const seen: string[] = []
  reportDiagnostics([warning, warning], 'Page.tsx', (message) => seen.push(message))
  assert.deepEqual(seen, [
    `${formatDiagnostic(warning, 'Page.tsx')}\n  ${diagnosticUrl(warning.code)}`,
    formatDiagnostic(warning, 'Page.tsx'),
  ])
})

test('an error stops the build, whichever integration is asking', () => {
  // The reason this is shared rather than Metro's own: every
  // error-severity diagnostic Hozo emits today comes from the Native
  // backend, so the Web integrations had never been handed one and warned
  // on everything. The first Web error added would have shipped.
  assert.throws(
    () => reportDiagnostics([warning, error], 'Page.tsx', () => {}),
    (thrown: Error) => {
      assert.match(thrown.message, /Page\.tsx cannot be compiled/)
      assert.match(thrown.message, /WEB_ONLY_PROPERTY_ON_NATIVE/)
      assert.ok(thrown.message.endsWith(`\n  ${diagnosticUrl(error.code)}`), thrown.message)
      // Only the errors are listed; the warning is not an error.
      assert.ok(!thrown.message.includes('DYNAMIC_CLASS_NAME_NOT_RESOLVED'))
      return true
    },
  )
})

test('nothing to report is not an error', () => {
  let called = false
  reportDiagnostics([], 'Page.tsx', () => {
    called = true
  })
  assert.ok(!called)
})

test('a warning names its file, relative to where the build started', () => {
  // Vite prints a plugin's warning without the module it came from (#2491).
  const file = path.join(process.cwd(), 'src', 'App.tsx')
  assert.equal(
    formatDiagnostic(warning, file),
    '[hozo] src/App.tsx: DYNAMIC_CLASS_NAME_NOT_RESOLVED: unreadable',
  )
  assert.equal(formatDiagnostic(warning), '[hozo] DYNAMIC_CLASS_NAME_NOT_RESOLVED: unreadable')
  // Outside the project, the whole path: there is nothing to be relative to.
  assert.match(formatDiagnostic(warning, '/elsewhere/App.tsx'), /\/elsewhere\/App\.tsx: /)
})

test("an installed package's warnings are its maintainers', not the app's", () => {
  // @hozo/ui ships source and is compiled with the app: 58 warnings about
  // files under node_modules on a build that used four of its components.
  for (const file of [
    '/app/node_modules/@hozo/ui/src/dialog.tsx',
    'C:\\app\\node_modules\\@hozo\\ui\\src\\dialog.tsx',
    // Metro's spelling, relative to the project root.
    'node_modules/@hozo/ui/src/dialog.tsx',
  ]) {
    assert.ok(isInstalledPackage(file), file)
    const seen: string[] = []
    reportDiagnostics([warning], file, (message) => seen.push(message))
    assert.deepEqual(seen, [], file)
    // An error still stops the build: a dependency that cannot compile is
    // the app's problem too.
    assert.throws(() => reportDiagnostics([error], file, () => {}), /cannot be compiled/)
  }
  // A workspace package resolves to its real path, and its maintainers
  // build it there.
  assert.ok(!isInstalledPackage('/repo/packages/ui/src/dialog.tsx'))
  assert.ok(!isInstalledPackage('/app/src/node_modules_helpers.ts'))
})

test('the warnings it left out are counted, and the build says so once', () => {
  // Dropped without a trace, nothing told a library's author that there
  // was anything to see, or how to see it (#2508).
  const hidden = 'node_modules/@hozo/ui/src/dialog.tsx'
  assert.equal(
    reportDiagnostics([warning, warning], hidden, () => {}),
    2,
  )
  assert.equal(
    reportDiagnostics([warning], 'src/App.tsx', () => {}),
    0,
  )
  assert.equal(hiddenWarningsSummary(0), undefined)
  assert.equal(
    hiddenWarningsSummary(1),
    `[hozo] 1 warning in installed packages not shown; set ${SHOW_INSTALLED_WARNINGS}=1 to show them`,
  )
  assert.match(hiddenWarningsSummary(57) ?? '', /^\[hozo\] 57 warnings in installed packages/)
})

test('the variable the summary names shows them', () => {
  const file = 'node_modules/@hozo/ui/src/dialog.tsx'
  const before = process.env[SHOW_INSTALLED_WARNINGS]
  process.env[SHOW_INSTALLED_WARNINGS] = '1'
  try {
    const seen: string[] = []
    assert.equal(
      reportDiagnostics([warning], file, (message) => seen.push(message)),
      0,
    )
    assert.deepEqual(seen, [formatDiagnostic(warning, file)])
  } finally {
    if (before === undefined) delete process.env[SHOW_INSTALLED_WARNINGS]
    else process.env[SHOW_INSTALLED_WARNINGS] = before
  }
})

test('a class prop handed on is for the audits, not the build', () => {
  // A component passing on the className it was given has nothing to
  // change; printed, it was 21 of @hozo/ui's 57 lines (#2509).
  const handedOn = {
    code: 'CLASS_NAME_PASSED_THROUGH',
    message: 'className',
    severity: 'info' as const,
    line: 1,
    column: 1,
  }
  const hint = { ...handedOn, code: 'MOTION_IGNORES_REDUCED_MOTION' }
  const seen: string[] = []
  assert.equal(
    reportDiagnostics([handedOn, hint], 'src/Card.tsx', (message) => seen.push(message)),
    0,
  )
  // The reduced-motion hint is info too, and still printed: it says what
  // to write (decision 007).
  assert.equal(seen.length, 1)
  assert.ok(seen[0]?.startsWith(formatDiagnostic(hint, 'src/Card.tsx')), seen[0])
  // Nor is it counted among an installed package's hidden warnings.
  assert.equal(
    reportDiagnostics([handedOn], 'node_modules/@hozo/ui/src/card.tsx', () => {}),
    0,
  )
})
