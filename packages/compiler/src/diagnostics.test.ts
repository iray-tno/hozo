import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'

import { formatDiagnostic, isInstalledPackage, reportDiagnostics } from './diagnostics.ts'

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

test('warnings go to the caller, one line each', () => {
  const seen: string[] = []
  reportDiagnostics([warning, warning], 'Page.tsx', (message) => seen.push(message))
  assert.deepEqual(seen, [
    formatDiagnostic(warning, 'Page.tsx'),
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
