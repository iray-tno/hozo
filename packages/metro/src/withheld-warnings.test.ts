import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import {
  recordWithheld,
  WithheldWarnings,
  withheldDirectory,
  withheldWarningsHook,
} from './withheld-warnings.ts'

function project() {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-withheld-'))
  const write = (relative: string, content: string) => {
    const file = path.join(root, relative)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
    return file
  }
  return { root, write, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

test('a bundle counts the warnings left out of the installed files it contains', () => {
  const { root, write, cleanup } = project()
  try {
    const dialog = write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog')
    const button = write('node_modules/@hozo/ui/src/button.tsx', 'button')
    const app = write('src/App.tsx', 'app')
    // Metro names files relative to the project root.
    recordWithheld(root, 'node_modules/@hozo/ui/src/dialog.tsx', 'classes', 3)
    recordWithheld(root, 'node_modules/@hozo/ui/src/dialog.tsx', 'components', 2)
    recordWithheld(root, 'node_modules/@hozo/ui/src/button.tsx', 'classes', 4)
    // The app's own warnings are shown, so there is nothing to count.
    recordWithheld(root, 'src/App.tsx', 'classes', 9)

    const tally = new WithheldWarnings(root)
    assert.equal(tally.total([dialog, button, app]), 9)
    // Only what the bundle contains: a file it no longer imports drops out.
    assert.equal(tally.total([dialog, app]), 5)
  } finally {
    cleanup()
  }
})

test('a site compiled again replaces its count instead of adding to it', () => {
  // A transform Metro retries, or repeats for another platform, reports the
  // same file twice; and a count that went down has to go down here too.
  const { root, write, cleanup } = project()
  try {
    const dialog = write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog')
    recordWithheld(root, dialog, 'classes', 3)
    recordWithheld(root, dialog, 'classes', 3)
    const tally = new WithheldWarnings(root)
    assert.equal(tally.total([dialog]), 3)
    recordWithheld(root, dialog, 'classes', 0)
    assert.equal(tally.total([dialog]), 0)
  } finally {
    cleanup()
  }
})

test('a file changed since its count was written does not count', () => {
  // Reinstalled or patched: Metro compiles it again and a new line follows.
  const { root, write, cleanup } = project()
  try {
    const dialog = write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog')
    recordWithheld(root, dialog, 'classes', 3)
    const tally = new WithheldWarnings(root)
    assert.equal(tally.total([dialog]), 3)
    write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog, patched')
    assert.equal(tally.total([dialog]), 0)
    // Same size, a different mtime: still a different file.
    write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog')
    recordWithheld(root, dialog, 'classes', 3)
    assert.equal(tally.total([dialog]), 3)
    utimesSync(dialog, new Date(2000, 0, 1), new Date(2000, 0, 1))
    assert.equal(tally.total([dialog]), 0)
  } finally {
    cleanup()
  }
})

test("the workers' lines are merged into one file a later process reads", () => {
  // A warm build compiles nothing, so the count it prints comes from here.
  const { root, write, cleanup } = project()
  try {
    const dialog = write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog')
    recordWithheld(root, dialog, 'classes', 3)
    assert.equal(new WithheldWarnings(root).total([dialog]), 3)
    assert.deepEqual(readdirSync(withheldDirectory(root)), ['records.json'])
    assert.equal(new WithheldWarnings(root).total([dialog]), 3)
  } finally {
    cleanup()
  }
})

test('the hook prints when a bundle’s count changes, and keeps the hook it wraps', () => {
  const { root, write, cleanup } = project()
  try {
    const dialog = write('node_modules/@hozo/ui/src/dialog.tsx', 'dialog')
    const printed: string[] = []
    const wrapped: unknown[] = []
    const hook = withheldWarningsHook(
      root,
      (_graph, delta) => {
        wrapped.push(delta)
        return 'previous'
      },
      (message) => printed.push(message),
    )
    const graph = (platform: string) => ({
      dependencies: new Map([[dialog, {}]]),
      entryPoints: [path.join(root, 'index.js')],
      transformOptions: { platform },
    })

    // Nothing left out, nothing said.
    assert.equal(hook(graph('ios'), 'first'), 'previous')
    assert.deepEqual(printed, [])

    recordWithheld(root, dialog, 'classes', 3)
    hook(graph('ios'), 'second')
    // Fast Refresh calls it again with the same count: said once.
    hook(graph('ios'), 'third')
    assert.equal(printed.length, 1)
    assert.match(printed[0], /^\[hozo\] 3 warnings in installed packages not shown/)
    // Another platform is another bundle.
    hook(graph('android'), 'fourth')
    assert.equal(printed.length, 2)
    assert.deepEqual(wrapped, ['first', 'second', 'third', 'fourth'])
  } finally {
    cleanup()
  }
})
