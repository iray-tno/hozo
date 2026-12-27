import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '@hozo/compiler'
import { lowerModule, nativeCallerMarks } from '@hozo/compiler/lower'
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

const CALLERS = /\b(?:\w*C|c)lassName\b/

/** Each `…ClassName={…}` in `code`, with what stands between its braces. */
function classProps(code: string) {
  const found: { prop: string; list: string }[] = []
  for (const { 0: prop, index } of code.matchAll(/\b(?:\w*C|c)lassName(?==\{)/g)) {
    const start = index + prop.length + 2
    let end = start
    for (let depth = 1, quote = ''; depth > 0; end++) {
      const at = code[end]
      assert.ok(at, `${prop} does not end`)
      if (quote) {
        if (at === '\\') end++
        else if (at === quote) quote = ''
      } else if (/['"`]/.test(at)) quote = at
      else if (at === '{') depth++
      else if (at === '}') depth--
    }
    found.push({ prop, list: code.slice(start, end - 1) })
  }
  return found
}

/**
 * The words a list comes to when the program runs: `caller` for a class of the
 * caller's, `?own.box` for whatever else only the program knows. A condition
 * is one of those, so it holds; the second pass is for the ones under a `!`.
 */
function wordsOf(list: string) {
  const unknown = (name: string): unknown =>
    new Proxy(() => {}, {
      apply: () => unknown(`${name}()`),
      get: (_, key) => {
        if (key === Symbol.toPrimitive) return () => ` ?${name} `
        if (typeof key === 'symbol') return undefined
        return CALLERS.test(key) ? 'caller' : unknown(`${name}.${key}`)
      },
    })
  const known: Record<string, unknown> = {
    Boolean,
    String,
    cx: (...parts: unknown[]) => parts.filter(Boolean).join(' '),
  }
  const names = new Proxy(known, {
    has: () => true,
    get: (_, key) => {
      if (typeof key === 'symbol') return undefined
      return known[key] ?? (CALLERS.test(key) ? 'caller' : unknown(key))
    },
  })
  const run = (value: string) =>
    String(new Function('names', `with (names) return (${value})`)(names))
  return [run(list), run(list.replaceAll(/!(?!=)/g, ''))].map((words) =>
    words.split(/\s+/).filter(Boolean),
  )
}

// A class of the component's own that is still a word when the program runs
// weighs what its caller's does, and their names then decide between the two
// (#3090). The compiler takes the component's from each list that it can read,
// on an element it knows: a primitive, or one with a contract in
// `scripts/style-slots/catalog.mjs`. So keep them in constants at the top of
// the file, and hand the caller's on alone to a component of the file's own.
test("nothing but the compiler's work stands beside a caller's classes in a UI wrapper", async (t) => {
  const ui = new URL('../../ui/', import.meta.url)
  const root = fileURLToPath(ui)
  const compiler = createCompiler(
    await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', root),
  )
  t.mock.method(console, 'warn', () => {})
  const wrong: string[] = []
  const lists = { web: 0, native: 0 }
  for (const name of readdirSync(new URL('src/', ui)).filter((name) => name.endsWith('.tsx'))) {
    const file = fileURLToPath(new URL(`src/${name}`, ui))
    const source = readFileSync(file, 'utf8')
    const web = lowerModule(source, file, file, compiler, root)?.code ?? source
    const native = transformHozoSource(source, file, root, compiler) ?? source
    for (const { prop, list } of classProps(web).filter(({ list }) => CALLERS.test(list))) {
      lists.web++
      const own = wordsOf(list).flatMap((words) =>
        words.filter((word) => word !== 'caller' && !word.startsWith('hozo-')),
      )
      if (own.length > 0) wrong.push(`Web, ${name}: ${prop} has ${[...new Set(own)].join(' ')}`)
    }
    // A style array is in order already. A class prop says where the caller's begin.
    for (const { prop, list } of classProps(native).filter(({ list }) => CALLERS.test(list))) {
      lists.native++
      const own = wordsOf(list).flatMap((words) =>
        words.slice(words.indexOf('hozo-caller') + 1).filter((word) => word !== 'caller'),
      )
      // React Native has no files dragged over an element.
      if (own.length > 0 && prop !== 'activeClassName')
        wrong.push(`React Native, ${name}: ${prop} has ${[...new Set(own)].join(' ')}`)
    }
  }
  assert.deepEqual(wrong, [])
  assert.ok(lists.web >= 100, 'finding no list must not make this check green')
  assert.ok(lists.native >= 40, 'finding no list must not make this check green')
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
