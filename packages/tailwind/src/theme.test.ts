import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

import {
  compile,
  compileNative,
  createCompiler,
  openCandidateCache,
  prepareFinalTailwindContext,
} from '@hozo/compiler'
import { loadTheme, prepareTailwindOrder, stylesheetPath, toHex } from './theme.ts'

/** Writes a stylesheet somewhere Tailwind can resolve imports from. */
async function themeFrom(css: string) {
  const dir = mkdtempSync(path.join(import.meta.dirname, '.theme-test-'))
  try {
    writeFileSync(path.join(dir, 'app.css'), css)
    return await loadTheme(css, dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('a project token is read alongside the default palette', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-brand: oklch(62% 0.19 259); }`)

  const brand = theme.colors.find((c) => c.token === 'brand')
  assert.equal(brand?.oklch, 'oklch(62% 0.19 259)')
  assert.equal(brand?.hex, '#3581f6')
  // The defaults are still there: a `@theme` block adds to the palette
  // rather than replacing it, and reading only the custom ones would make
  // `bg-red-500` stop resolving the moment a project defined anything.
  assert.ok(theme.colors.some((c) => c.token === 'red-500'))
})

test('a token the project redefines wins over the built-in copy', async () => {
  // Tailwind lets a `@theme` redefine `--color-blue-500`. A compiler that
  // preferred its own bundled palette would render a colour the project
  // had explicitly changed.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-blue-500: oklch(50% 0.2 200); }`)
  const blue = theme.colors.find((c) => c.token === 'blue-500')
  assert.equal(blue?.oklch, 'oklch(50% 0.2 200)')

  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="bg-blue-500" /> }\n`
  const css = createCompiler(theme).compile(source)[0].css
  assert.match(css, /background-color: var\(--color-blue-500\)/)
  assert.match(css, /--color-blue-500: oklch\(50% 0\.2 200\)/)
})

test('a custom colour reaches both backends in the spelling each needs', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-brand: oklch(62% 0.19 259); }`)
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="bg-brand" /> }\n`

  // Web delivers the declaration at its root scope; React Native takes hex.
  const css = createCompiler(theme).compile(source)[0].css
  assert.match(css, /background-color: var\(--color-brand\)/)
  assert.match(css, /--color-brand: oklch\(62% 0\.19 259\)/)
  assert.match(createCompiler(theme).compileNative(source)[0].styles, /backgroundColor: '#3581f6'/)
})

test('project theme colours stay live in compiled and candidate CSS', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme {
      --color-fg: #e6edf3;
      --color-accent: #ff0000;
      --color-from-runtime: var(--runtime-color);
    }
    @theme inline { --color-inline-accent: var(--color-accent); }
    .light { --color-fg: #1f2328; --color-accent: #0000ff; }`)
  const classes = 'text-fg bg-accent/10 border-inline-accent outline-from-runtime'
  const source = `import { Text } from '@hozo/core'; export const C = () => <Text className="${classes}" />`
  const compiler = createCompiler(theme)
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', `export const classes = '${classes}'`, 1)

  for (const css of [compiler.compile(source)[0].css, cache.renderCss(theme)]) {
    assert.match(css, /color: var\(--color-fg\)/)
    assert.match(css, /--color-fg: #e6edf3/)
    assert.match(css, /color-mix\(in oklab, var\(--color-accent\) 10%, transparent\)/)
    assert.match(css, /border-color: var\(--color-accent\)/)
    assert.match(css, /outline-color: var\(--color-from-runtime\)/)
    assert.match(css, /--color-from-runtime: var\(--runtime-color\)/)
  }
  const native = compiler.compileNative(source)[0].styles
  assert.match(native, /color: '#e6edf3'/)
  assert.match(native, /backgroundColor: 'rgba\(255, 0, 0, 0\.1\)'/)
  assert.match(native, /borderColor: '#ff0000'/)
})

test("font-sans, font-serif and font-mono follow the project's --font-* tokens (#1691)", async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --font-mono: "Cascadia Code", "Fira Code", "Consolas", monospace; }
    @theme inline { --font-serif: Georgia, serif; }`)
  const classes = 'font-mono font-sans font-serif'
  const source = (name: string) =>
    `import { Text } from '@hozo/core'; export const C = () => <Text className="${name}" />`
  const compiler = createCompiler(theme)
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', `export const classes = '${classes}'`, 1)

  for (const css of [compiler.compile(source('font-mono'))[0].css, cache.renderCss(theme)]) {
    // Tailwind's own spelling, and the project's value delivered beside it.
    assert.match(css, /font-family: var\(--font-mono\)/)
    assert.match(css, /--font-mono: "Cascadia Code", "Fira Code", "Consolas", monospace/)
    assert.doesNotMatch(css, /SFMono-Regular/)
  }
  // An untouched token is still Tailwind's, read from its theme.
  const sans = compiler.compile(source('font-sans'))[0].css
  assert.match(sans, /font-family: var\(--font-sans\)/)
  assert.match(sans, /--font-sans: -apple-system, BlinkMacSystemFont/)
  // An inline token is written out, as Tailwind writes it.
  assert.match(compiler.compile(source('font-serif'))[0].css, /font-family: Georgia, serif/)

  const native = compiler.compileNative(source('font-mono'))[0].styles
  assert.match(native, /fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace'/)
  // Tailwind writes its default stack across lines; a line break inside the
  // literal is a module that does not parse.
  assert.match(
    compiler.compileNative(source('font-sans'))[0].styles,
    /fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", [^'\n]*'/,
  )
})

test('default and inline theme colors have the same semantics on ready, retained and candidate paths', async () => {
  const css = `@import "tailwindcss";
    @theme { --color-project: #e6edf3; }
    @theme default { --color-defaulted: #ff0000; }
    @theme inline {
      --color-literal: #123456;
      --color-alias: var(--color-defaulted);
    }`
  const names = [
    'text-red-500',
    'bg-defaulted/10',
    'text-project',
    'border-literal',
    'outline-alias',
  ]
  const source = `import { Text } from '@hozo/core'; export const C = () => <>
    ${names.map((name) => `<Text className="${name}" />`).join('\n')}
  </>`
  const theme = await themeFrom(css)
  const compiler = createCompiler(theme)
  const context = async (candidates: string[]) =>
    prepareFinalTailwindContext(
      JSON.stringify((await prepareTailwindOrder(css, import.meta.dirname, candidates)).snapshot),
    )
  const complete = await context(names)
  const ready = compiler.compileWebOrPrepare(source, complete)
  assert.ok(Array.isArray(ready), 'a complete context must use direct ready emission')
  const retained = compiler.compileWebOrPrepare(source, await context([]))
  assert.ok(!Array.isArray(retained), 'an incomplete context must retain the parse')
  const preview = retained.preview()
  const emitted = retained.emit(complete)
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', JSON.stringify(names.join(' ')), 1)

  for (const output of [
    compiler
      .compile(source)
      .map((part) => part.css)
      .join('\n'),
    ready.map((part) => part.css).join('\n'),
    preview.map((part) => part.css).join('\n'),
    emitted.map((part) => part.css).join('\n'),
    cache.renderCss(theme),
  ]) {
    assert.match(output, /color: var\(--color-red-500\)/)
    assert.match(output, /--color-red-500: oklch\(63\.7% 0\.237 25\.331\)/)
    assert.match(output, /color-mix\(in oklab, var\(--color-defaulted\) 10%, transparent\)/)
    assert.match(output, /color: var\(--color-project\)/)
    assert.match(output, /border-color: #123456/)
    assert.match(output, /outline-color: var\(--color-defaulted\)/)
    assert.doesNotMatch(output, /var\(--color-(?:literal|alias)[,)]/)
  }
  const native = compiler
    .compileNative(source)
    .map((part) => part.styles)
    .join('\n')
  assert.match(native, /color: '#fb2c36'/)
  assert.match(native, /backgroundColor: 'rgba\(255, 0, 0, 0\.1\)'/)
})

test('without a theme the same source is unresolved, not wrong', async () => {
  // What every project got before this existed, and what a project still
  // gets for a token nothing defines. Both backends say "unresolved" in
  // their own way rather than inventing a colour.
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="bg-brand" /> }\n`
  assert.match(compile(source)[0].css, /background-color: var\(--hozo-color-brand\)/)
  assert.match(compileNative(source)[0].styles, /hozo-unresolved:brand/)
})

test('a colour that will not convert is left out rather than guessed', () => {
  assert.equal(toHex('oklch(62% 0.19 259)'), '#3581f6')
  assert.equal(toHex('not a colour'), null)
  // The backends have a defined answer for a token they can't resolve, and
  // that beats a colour that is nearly right.
  assert.equal(toHex(''), null)
})

test('a project spacing scale reaches every spacing utility', async () => {
  // The failure this fixes was silent, unlike the colour one: a project
  // setting `--spacing` got the right number of steps at the wrong size,
  // and the output was an ordinary padding.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --spacing: 0.2rem; }`)
  assert.equal(theme.spacingPx, 3.2)

  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="p-4 -mt-2 gap-3 border-2" /> }\n`
  const css = createCompiler(theme).compile(source)[0].css

  assert.match(css, /padding-top: 12\.8px/)
  // Negation happens in steps, so the sign survives the scale.
  assert.match(css, /margin-top: -6\.4px/)
  // Resolved, not left as arithmetic -- and rounded, since the product is
  // written into the stylesheet as a literal.
  assert.match(css, /gap: 9\.6px/)
  // A border width is absolute whatever the spacing scale is, which is why
  // the two are different kinds of length rather than one number.
  assert.match(css, /border-top-width: 2px/)
})

test('a project radius token reaches both backends, through its var() chain', async () => {
  // `@hozo/ui`'s theme writes these as references to Tailwind's own scale.
  // Unread, `rounded-hozo-control` compiled to nothing and passed through.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --radius-hozo-control: var(--radius-lg); --radius-pill: 20px; }`)
  assert.deepEqual(
    theme.radii?.filter((radius) => ['hozo-control', 'pill'].includes(radius.name)),
    [
      { name: 'hozo-control', px: 8 },
      { name: 'pill', px: 20 },
    ],
  )

  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="rounded-hozo-control rounded-t-pill" /> }\n`
  const compiler = createCompiler(theme)
  const css = compiler.compile(source)[0].css
  assert.match(css, /border-radius: 8px/)
  assert.match(css, /border-top-left-radius: 20px/)
  const native = compiler.compileNative(source)[0].styles
  assert.match(native, /borderRadius: 8,/)
  assert.match(native, /borderTopRightRadius: 20,/)
})

test('overriding the built-in radius scale reaches both compiled and candidate paths', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --radius-lg: 10px; --radius-sm: 0px; --radius-hozo-control: var(--radius-lg); }`)
  assert.equal(theme.radii?.find((radius) => radius.name === 'lg')?.px, 10)
  const compiler = createCompiler(theme)
  for (const [className, css, native] of [
    ['rounded-lg', 'border-radius: 10px', 'borderRadius: 10,'],
    ['rounded-t-lg', 'border-top-left-radius: 10px', 'borderTopRightRadius: 10,'],
    ['rounded-s-lg', 'border-start-start-radius: 10px', 'borderEndStartRadius: 10,'],
    ['rounded-ee-lg', 'border-end-end-radius: 10px', 'borderEndEndRadius: 10,'],
    ['rounded-sm', 'border-radius: 0px', 'borderRadius: 0,'],
    ['rounded-hozo-control', 'border-radius: 10px', 'borderRadius: 10,'],
  ]) {
    const source = `import { View } from '@hozo/core'; const el = <View className="${className}" />`
    assert.ok(compiler.compile(source)[0].css.includes(css), className)
    const output = compiler.compileNative(source)[0]
    assert.ok(output.styles.includes(native), className)
    assert.ok(output.jsx.includes('hozoStyles.hozo0'), 'the emitted style must be applied')
  }
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', "export const classes = 'rounded-lg rounded-s-lg'", 1)
  assert.ok(cache.renderCss(theme).includes('border-radius: 10px'))
  assert.ok(cache.renderCss(theme).includes('border-start-start-radius: 10px'))
  assert.ok(cache.renderNativeModule(theme).includes('borderRadius: 10'))
  assert.ok(cache.renderNativeModule(theme).includes('borderStartStartRadius: 10'))
})

test('a screen width is the breakpoint the project declares, compiled and from candidates', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --breakpoint-md: 40rem; --breakpoint-lg: var(--breakpoint-md); }`)
  const cache = openCandidateCache()
  cache.scanFile(
    'classes.ts',
    "export const classes = 'max-w-screen-md max-w-screen-lg max-w-screen-xl'",
    1,
  )
  const [css, native] = [cache.renderCss(theme), cache.renderNativeModule(theme)]
  for (const [name, px, web = `${px}px`] of [
    ['md', 640],
    ['lg', 640],
    // Left alone by the project, so in the unit Tailwind writes.
    ['xl', 1280, '80rem'],
  ]) {
    const source = `import { View } from '@hozo/core'; const el = <View className="max-w-screen-${name}" />`
    const compiler = createCompiler(theme)
    assert.ok(compiler.compile(source)[0].css.includes(`max-width: ${web}`), `${name}`)
    assert.ok(compiler.compileNative(source)[0].styles.includes(`maxWidth: ${px},`), `${name}`)
    assert.ok(css.includes(`max-width: ${web}`), `${name}`)
    assert.ok(native.includes(`maxWidth: ${px}`), `${name}`)
  }
})

test('md:, max-md: and container follow the breakpoint the project declares', async () => {
  const names = 'container md:p-4 max-md:p-2'
  const theme = await themeFrom(`@import "tailwindcss"; @theme { --breakpoint-md: 40rem; }`)
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', `export const classes = '${names}'`, 1)
  const source = `import { View } from '@hozo/core'; const el = <View className="${names}" />`
  const compiler = createCompiler(theme)
  for (const css of [compiler.compile(source)[0].css, cache.renderCss(theme)]) {
    assert.match(css, /@media \(width >= 640px\)/)
    assert.match(css, /@media \(width < 640px\)/)
    assert.match(css, /max-width: 640px/)
    assert.doesNotMatch(css, /768px|48rem/)
  }
  const native = compiler.compileNative(source)[0]
  assert.ok(native.prelude.includes('const __hozoWidth_640 = useHozoWidthAtLeast(640)'))
  assert.ok(!native.prelude.some((line) => line.includes("useHozoBreakpoint('md')")))
  assert.match(native.styles, /maxWidth: 640,/)
})

test('max-w-md and @md: follow the container size the project declares', async () => {
  const names = 'max-w-md basis-lg @md:p-4'
  const theme = await themeFrom(`@import "tailwindcss"; @theme { --container-md: 10rem; }`)
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', `export const classes = '${names}'`, 1)
  const source = `import { View } from '@hozo/core'; const el = <View className="@container"><View className="${names}" /></View>`
  const compiler = createCompiler(theme)
  for (const css of [compiler.compile(source)[0].css, cache.renderCss(theme)]) {
    assert.match(css, /max-width: 160px/)
    assert.match(css, /flex-basis: 512px/)
    assert.match(css, /@container \(width >= 160px\)/)
    assert.doesNotMatch(css, /448px/)
  }
  const native = compiler.compileNative(source)[0]
  assert.match(native.jsx, />= 160/)
  for (const code of [native.styles, cache.renderNativeModule(theme)]) {
    assert.match(code, /maxWidth: 160/)
    assert.match(code, /flexBasis: 512/)
  }
})

test('a breakpoint and a container size the project adds are compiled, also from candidates', async () => {
  const names = '3xl:p-4 max-w-page @page:p-2'
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --breakpoint-3xl: 120rem; --container-page: 45rem; }`)
  const cache = openCandidateCache()
  cache.scanFile('classes.ts', `export const classes = '${names}'`, 1)
  const source = `import { View } from '@hozo/core'; const el = <View className="@container"><View className="${names}" /></View>`
  const compiler = createCompiler(theme)
  for (const css of [compiler.compile(source)[0].css, cache.renderCss(theme)]) {
    assert.match(css, /@media \(width >= 1920px\)/)
    assert.match(css, /max-width: 720px/)
    assert.match(css, /@container \(width >= 720px\)/)
  }
  const native = compiler.compileNative(source)[0]
  assert.deepEqual(native.diagnostics, [])
  assert.ok(native.prelude.some((line) => line.includes('useHozoWidthAtLeast(1920)')))
  assert.match(native.jsx, />= 720/)
  for (const code of [native.styles, cache.renderNativeModule(theme)])
    assert.match(code, /maxWidth: 720/)
  // Another project's scan of the same source, whose theme names neither.
  assert.equal(cache.renderCss({ colors: [] }).trim(), '')
})

test('a container size that is not a number of pixels is used as written, or estimated', async () => {
  const theme = await themeFrom(`@import "tailwindcss"; @theme { --container-md: 60ch; }`)
  const source = `import { View } from '@hozo/core'; const el = <View className="@container"><View className="max-w-md @md:p-4" /></View>`
  const compiler = createCompiler(theme)
  const { css } = compiler.compile(source)[0]
  assert.match(css, /max-width: 60ch/)
  assert.match(css, /@container \(width >= 60ch\)/)
  const native = compiler.compileNative(source)[0]
  // 60 characters at half of React Native's 14px; the query is refused.
  assert.match(native.styles, /maxWidth: 420,/)
  assert.equal(native.diagnostics.length, 2)
  assert.doesNotMatch(native.styles + native.jsx, /448/)
})

test('explicit radii ignore scale overrides, while a default theme keeps every scale value', async () => {
  const theme = await themeFrom(
    `@import "tailwindcss"; @theme { --radius-lg: 10px; --radius-sm: 0px; }`,
  )
  const compiler = createCompiler(theme)
  for (const className of ['rounded', 'rounded-none', 'rounded-full', 'rounded-[8px]']) {
    const source = `import { View } from '@hozo/core'; const el = <View className="${className}" />`
    assert.equal(compiler.compile(source)[0].css, compile(source)[0].css)
    assert.equal(compiler.compileNative(source)[0].styles, compileNative(source)[0].styles)
  }
  const defaultCompiler = createCompiler(await themeFrom('@import "tailwindcss";'))
  for (const name of ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl']) {
    const source = `import { View } from '@hozo/core'; const el = <View className="rounded-${name}" />`
    assert.equal(defaultCompiler.compile(source)[0].css, compile(source)[0].css)
    assert.equal(defaultCompiler.compile(source)[0].jsx, compile(source)[0].jsx)
    assert.equal(defaultCompiler.compileNative(source)[0].styles, compileNative(source)[0].styles)
  }
})

test('a spacing scale Hozo cannot read leaves the default alone', async () => {
  // Guessing here would rescale every padding, margin and gap in the
  // project by a number nobody chose.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --spacing: calc(1rem / 3); }`)
  assert.equal(theme.spacingPx, undefined)
})

test('p-px stays one physical pixel', async () => {
  // Tailwind means a hairline by it, not a step of anything.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --spacing: 0.2rem; }`)
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="p-px" /> }\n`
  const css = createCompiler(theme).compile(source)[0].css
  assert.match(css, /padding-top: 1px/)
})

test('a token defined as another token resolves to what that one is', async () => {
  // The way Tailwind's own documentation writes a semantic theme, and the
  // way a design system wants to: a name that says what a colour is for,
  // pointing at the palette entry it happens to be.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-brand: var(--color-indigo-600); }`)

  const brand = theme.colors.find((c) => c.token === 'brand')
  const indigo = theme.colors.find((c) => c.token === 'indigo-600')
  assert.ok(indigo, 'the palette entry it points at')
  assert.equal(brand?.hex, indigo?.hex, 'the same colour, not a missing one')
  assert.equal(brand?.oklch, indigo?.oklch)
})

test('a chain of references is followed to the end of it', async () => {
  // One semantic name pointing at another is the same idea a level on: a
  // component says `bg-button-fill`, the theme says that is the accent, and
  // the accent is a palette entry.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme {
      --color-accent: var(--color-indigo-600);
      --color-button-fill: var(--color-accent);
    }`)

  const fill = theme.colors.find((c) => c.token === 'button-fill')
  const indigo = theme.colors.find((c) => c.token === 'indigo-600')
  assert.equal(fill?.hex, indigo?.hex)
})

test('a reference that goes nowhere takes its fallback, as CSS would', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-brand: var(--color-not-a-token, oklch(62% 0.19 259)); }`)

  assert.equal(theme.colors.find((c) => c.token === 'brand')?.hex, '#3581f6')
})

test('a reference with nowhere to go and no fallback is left out, not guessed', async () => {
  // The rule the rest of this function follows: a colour that cannot be
  // resolved is absent rather than approximated, because the backends each
  // have a defined answer for an absent token and none for a wrong one.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-brand: var(--defined-somewhere-else); }`)

  assert.equal(
    theme.colors.find((c) => c.token === 'brand'),
    undefined,
  )
})

test('a token that refers to itself ends the walk rather than the process', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme {
      --color-ouroboros: var(--color-worm);
      --color-worm: var(--color-ouroboros);
    }`)

  assert.equal(
    theme.colors.find((c) => c.token === 'ouroboros'),
    undefined,
  )
})

/** A package installed under `dir`, with the tokens a library would ship. */
function installed(dir: string, name: string, css: string): void {
  const home = path.join(dir, 'node_modules', ...name.split('/'))
  mkdirSync(path.join(home, 'src'), { recursive: true })
  writeFileSync(
    path.join(home, 'package.json'),
    JSON.stringify({ name, version: '0.0.0', exports: { './theme.css': './src/theme.css' } }),
  )
  writeFileSync(path.join(home, 'src', 'theme.css'), css)
}

test('a project can import the tokens a package ships', async () => {
  // #649 one layer up: a library whose whole content is an `@theme` block was
  // unreadable, because every `@import` but `tailwindcss` was treated as a
  // path. `@import "@acme/ui/theme.css"` became `<parent>/@acme/ui/theme.css`
  // and threw.
  const dir = mkdtempSync(path.join(import.meta.dirname, '.theme-test-'))
  try {
    installed(dir, '@acme/ui', '@theme { --color-brand: var(--color-indigo-600); }')
    writeFileSync(path.join(dir, 'app.css'), '')
    const theme = await loadTheme('@import "tailwindcss";\n@import "@acme/ui/theme.css";\n', dir)
    const brand = theme.colors.find((c) => c.token === 'brand')
    const indigo = theme.colors.find((c) => c.token === 'indigo-600')
    assert.ok(indigo)
    assert.equal(brand?.hex, indigo?.hex, 'the package’s token, resolved')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a relative import resolves against the stylesheet, not its parent', () => {
  // The bug the line above uncovered. Tailwind hands `loadStylesheet` the
  // *base directory* rather than a file, so taking its `dirname` climbed one
  // level for every import -- which nothing noticed, because until now no
  // project imported anything but `tailwindcss`, and that is answered without
  // looking at the base at all.
  assert.equal(stylesheetPath('./tokens.css', '/a/b'), path.resolve('/a/b/tokens.css'))
  assert.equal(stylesheetPath('../tokens.css', '/a/b'), path.resolve('/a/tokens.css'))
})

test('tailwindcss keeps its own line, because its entry is not the stylesheet', () => {
  // Through `exports` it would resolve the JavaScript module beside the CSS.
  assert.match(stylesheetPath('tailwindcss', '/anywhere'), /index\.css$/)
})

test('a token paired by name carries its dark value', async () => {
  // The authoring form, and it is a naming convention because Tailwind's
  // design system reports one value per key: a `@theme` wrapped in
  // `@media (prefers-color-scheme: dark)` comes back holding only the dark
  // value, with the light one gone before this can see it. Two keys survive
  // because they are two keys.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme {
      --color-surface: var(--color-white);
      --color-surface--dark: var(--color-slate-900);
    }`)

  const surface = theme.colors.find((c) => c.token === 'surface')
  const slate = theme.colors.find((c) => c.token === 'slate-900')
  assert.equal(surface?.hex, '#ffffff')
  assert.equal(surface?.dark?.hex, slate?.hex, 'the dark half, resolved like any other token')
})

test('the dark half is not offered as a colour of its own', async () => {
  // Listing it would put `bg-surface--dark` beside `bg-surface` in the
  // utilities, which is a second way to say the thing the pairing exists to
  // say once.
  const theme = await themeFrom(`@import "tailwindcss";
    @theme {
      --color-surface: var(--color-white);
      --color-surface--dark: var(--color-slate-900);
    }`)

  assert.equal(
    theme.colors.find((c) => c.token === 'surface--dark'),
    undefined,
  )
})

test('an unpaired token has no dark half, which is most of them', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @theme { --color-brand: oklch(62% 0.19 259); }`)

  assert.equal(theme.colors.find((c) => c.token === 'brand')?.dark, undefined)
  assert.equal(theme.colors.find((c) => c.token === 'red-500')?.dark, undefined)
})

test("a project's own animation reaches both backends (decision 007, slice 3)", async () => {
  const theme = await themeFrom(`@import "tailwindcss";
@theme {
  --animate-wiggle: wiggle 1s ease-in-out infinite;
  @keyframes wiggle {
    0%, 100% { transform: rotate(-3deg); }
    50% { transform: rotate(3deg); opacity: 0.5; }
  }
}`)
  const wiggle = theme.animations?.find((animation) => animation.name === 'wiggle')
  assert.ok(wiggle, JSON.stringify(theme.animations))
  assert.equal(wiggle.shorthand, 'wiggle 1s ease-in-out infinite')
  assert.match(wiggle.keyframesCss ?? '', /@keyframes wiggle \{/)
  // Tailwind's four are Hozo's own, on the native driver; they are not read
  // from the theme.
  assert.ok(!theme.animations?.some((animation) => animation.name === 'spin'))

  const compiler = createCompiler(theme)
  const source = `import { View } from '@hozo/core'\nexport const C = () => <View className="animate-wiggle" />\n`
  const web = compiler.compile(source)[0]
  assert.ok(web)
  assert.match(web.css, /animation: wiggle 1s ease-in-out infinite;/)
  assert.match(web.css, /@keyframes wiggle/)
  const native = compiler.compileNative(source)[0]
  assert.ok(native)
  assert.equal(native.diagnostics.length, 0, JSON.stringify(native.diagnostics))
  assert.ok(
    native.prelude.some((line) => line.includes("rotate: '3deg'")),
    native.prelude.join('\n'),
  )

  // Without the theme the same class is carried on the Web and named on
  // Native, rather than gone.
  assert.doesNotMatch(compile(source)[0]?.css ?? '', /animation/)
  assert.ok(
    compileNative(source)[0]?.diagnostics.some(({ message }) => message.includes('animate-wiggle')),
  )
})

test('a frame declaration Native cannot read is named, not dropped in silence', async () => {
  // Tailwind's own `bounce` is written this way: a timing function per frame.
  const theme = await themeFrom(`@import "tailwindcss";
@theme {
  --animate-hop: hop 1s infinite;
  @keyframes hop {
    0%, 100% { transform: translateY(-25%); animation-timing-function: cubic-bezier(0.8, 0, 1, 1); }
    50% { transform: none; animation-timing-function: cubic-bezier(0, 0, 0.2, 1); }
  }
}`)
  const source = `import { View } from '@hozo/core'\nexport const C = () => <View className="animate-hop" />\n`
  const native = createCompiler(theme).compileNative(source)[0]
  assert.ok(native)
  assert.ok(
    native.diagnostics.some(({ message }) => message.includes('`animation-timing-function`')),
    JSON.stringify(native.diagnostics),
  )
  assert.ok(native.prelude.some((line) => line.includes('useHozoKeyframes(')))
})

test("a project's own dark variant is read, in each form Tailwind accepts (#1654)", async () => {
  const read = async (variant: string) =>
    (await themeFrom(`@import "tailwindcss";\n${variant}`)).darkSelector
  assert.equal(await read(''), undefined)
  assert.equal(
    await read('@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));'),
    '&:where([data-theme=dark], [data-theme=dark] *)',
  )
  assert.equal(await read('@custom-variant dark (.dark &);'), '.dark &')
  assert.equal(
    await read('@custom-variant dark { &:where(.dark *) { @slot; } }'),
    '&:where(.dark *)',
  )
  assert.equal(
    await read('@custom-variant dark (@media (prefers-contrast: more));'),
    '@media (prefers-contrast: more)',
  )
})

test('a dark variant reaches the compiled CSS in place of prefers-color-scheme', async () => {
  const theme = await themeFrom(`@import "tailwindcss";
    @custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
    @theme { --color-brand: oklch(62% 0.19 259); --color-brand--dark: oklch(80% 0.1 259); }`)
  const source =
    `import { View } from '@hozo/core'\n` +
    `export function C() { return <View className="bg-brand dark:p-2" /> }\n`
  const css = createCompiler(theme).compile(source)[0].css
  assert.doesNotMatch(css, /prefers-color-scheme/)
  assert.match(css, /:where\(\[data-theme=dark\], \[data-theme=dark\] \*\)/)
  assert.match(css, /var\(--color-brand\)/)
  assert.match(css, /--color-brand: oklch\(62% 0\.19 259\)/)
  assert.match(css, /var\(--color-brand--dark\)/)
  assert.match(css, /--color-brand--dark: oklch\(80% 0\.1 259\)/)
})
test('literal text utilities capture only a portable supplemental leading register', async () => {
  const input = '@theme { --color-brand:#123456; } @tailwind utilities;'
  const load = (declarations: string) =>
    themeFrom(`${input} @utility text-brand { ${declarations} }`)
  const good = await load('color:#123456; --tw-leading:41.5px;')
  assert.deepEqual(good.utilityLeadingRegisters, [{ name: 'text-brand', px: 41.5 }])
  for (const declarations of [
    'color:#ffffff; --tw-leading:41px;',
    'color:#123456; --tw-leading:1.5;',
    'color:#123456; --tw-leading:-41px;',
    'color:#123456; --tw-leading:41px !important;',
    'color:#123456; --tw-leading:var(--line);',
    'color:#123456; --tw-leading:41px; font-size:20px;',
    'color:#123456; &:hover { --tw-leading:41px; }',
  ])
    assert.equal((await load(declarations)).utilityLeadingRegisters, undefined, declarations)
})
