import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '@hozo/compiler'
import { nativeCallerMarks, previewAuditedOwnerBatch } from '@hozo/compiler/lower'
import { loadTheme } from '@hozo/tailwind'
import { transformHozoSource } from './transform.ts'

test('every actual UI TSX module reached from the public root can pass Native lowering', async (t) => {
  const ui = new URL('../../ui/', import.meta.url)
  const theme = await loadTheme(
    '@import "tailwindcss"; @import "./src/theme.css";',
    fileURLToPath(ui),
  )
  const compiler = createCompiler(theme)
  const original = console.warn
  console.warn = () => {}
  t.after(() => {
    console.warn = original
  })
  const failures: string[] = []
  let transformed = 0
  let marks = 0
  const files = readdirSync(new URL('src/', ui)).filter((name) => name.endsWith('.tsx'))
  assert.ok(files.length >= 30, 'the probe must cover the source-distributed wrappers')
  for (const name of files) {
    const file = fileURLToPath(new URL(`src/${name}`, ui))
    try {
      // null is valid: some wrappers deliberately stay on the owner-aware
      // runtime class path. A successful transform need not rewrite them.
      const source = readFileSync(file, 'utf8')
      const output = transformHozoSource(source, file, fileURLToPath(ui), compiler)
      if (output) transformed++
      // Each list that has its caller's classes in it says where they begin,
      // whatever was compiled around it (#3090).
      const expected = nativeCallerMarks(source, file).length
      assert.equal(output?.match(/\bhozo-caller\b/g)?.length ?? 0, expected)
      marks += expected
      if (['combobox.tsx', 'listbox.tsx', 'dialog.tsx', 'command-palette.tsx'].includes(name)) {
        assert.ok(output, `${name} must take the actual compiler path`)
        assert.match(output, /hozo(?:List)?ScrollY=\{true\}/)
      }
    } catch (error) {
      failures.push(`${name}: ${(error as Error).message}`)
    }
  }
  assert.deepEqual(failures, [])
  assert.ok(transformed >= 10, 'disabling every transform must not make this check green')
  assert.ok(marks >= 10, 'finding no list must not make this check green')
})

// A list that it cannot read, or cannot write a rule for, stays as it is
// written, and the classes' names then decide between the component and its
// caller (#3090).
test("the compiler takes each list that a UI wrapper puts its caller's classes in", async () => {
  const ui = new URL('../../ui/', import.meta.url)
  const compiler = createCompiler(
    await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', fileURLToPath(ui)),
  )
  const refused: string[] = []
  let lists = 0
  for (const name of readdirSync(new URL('src/', ui)).filter((name) => name.endsWith('.tsx'))) {
    const source = readFileSync(new URL(`src/${name}`, ui), 'utf8')
    const marks = nativeCallerMarks(source, name)
    const previews = previewAuditedOwnerBatch(source, compiler, 'web', name)
    for (const { spanStart, spanEnd, disposition } of previews.flatMap((row) => row.findings)) {
      const prop = source.slice(spanStart, spanEnd)
      const value = prop.slice(prop.indexOf('=') + 1)
      // `{className}` alone is the caller's from end to end.
      if (!/[cC]lassName\b/.test(value) || /^\{\w+\}$/.test(value)) continue
      lists++
      if (disposition === 'retained') refused.push(`Web, ${name}: ${prop}`)
      // React Native has no files dragged over an element.
      if (prop.startsWith('activeClassName=')) continue
      if (!marks.some((mark) => spanStart < mark.spanStart && mark.spanStart < spanEnd))
        refused.push(`React Native, ${name}: ${prop}`)
    }
  }
  assert.deepEqual(refused, [])
  assert.ok(lists >= 30, 'finding no list must not make this check green')
})

test('the actual UI Combobox wrapper lowers placeholder and validation to the input owner', async () => {
  const ui = new URL('../../ui/', import.meta.url)
  const file = fileURLToPath(new URL('src/combobox.tsx', ui))
  const theme = await loadTheme(
    '@import "tailwindcss"; @import "./src/theme.css";',
    fileURLToPath(ui),
  )
  const compiler = createCompiler(theme, [
    '@hozo/core',
    '@hozo/primitives',
    '@hozo/typography',
    '@hozo/patterns',
  ])
  const output = transformHozoSource(readFileSync(file, 'utf8'), file, fileURLToPath(ui), compiler)
  assert.ok(output)
  assert.match(output, /hozoInputPlaceholderTextColor=\{/)
  assert.match(output, /'aria-invalid': __hozoSlotAriaInvalid/)
  assert.match(output, /__hozoSlotAriaInvalid &&/)
  assert.match(output, /'aria-selected': __hozoSlotAriaSelected/)
  assert.match(output, /hozoOptionStyle=/)
  assert.doesNotMatch(output, /inputClassName=|optionClassName=/)
})
