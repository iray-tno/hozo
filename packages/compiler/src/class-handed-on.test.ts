import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createCompiler } from './index.ts'

// A component handing on the class props it was given, the shape every
// `@hozo/ui` component has: its own classes, then the caller's (#2509).
// `cx` from `@hozo/core`, which the compiler reads through; a helper
// of the file's own is opaque, and rightly reported as such.
const WRAPPER = `import { CommandPalette, cx } from '@hozo/core'
const panel = 'p-4 bg-white'
export function Palette({ className, panelClassName }: { className?: string; panelClassName?: string }) {
  return <CommandPalette className={cx('p-2', className)} panelClassName={cx(panel, panelClassName)} />
}
`

for (const backend of ['web', 'native'] as const) {
  test(`${backend}: a class prop handed on is named as written and is info`, () => {
    const compiler = createCompiler()
    const components =
      backend === 'web' ? compiler.compile(WRAPPER) : compiler.compileNative(WRAPPER)
    const diagnostics = components.flatMap((component) => component.diagnostics)
    assert.ok(diagnostics.length > 0, 'the audit still lists them')
    for (const diagnostic of diagnostics) {
      // Read from the source as written: the class plan's slot
      // (`__hozoClassPlan265[0]`) named nothing the author wrote, and could
      // not be told apart from any other opaque value.
      assert.doesNotMatch(diagnostic.message, /__hozoClassPlan/)
      // The slot's own prop, through `cx`, is handed on like `className`.
      assert.equal(diagnostic.code, 'CLASS_NAME_PASSED_THROUGH', diagnostic.message)
      assert.equal(diagnostic.severity, 'info')
      assert.doesNotMatch(diagnostic.message, / {2,}/, 'no run of spaces inside a sentence')
    }
  })
}
