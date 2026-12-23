import assert from 'node:assert/strict'
import test from 'node:test'

import { createCompiler } from '@hozo/compiler'
import { readRootVariables } from './root-variables.ts'
import { loadTheme } from './theme.ts'

// The shape `shadcn init` writes: the theme points at variables that `:root`
// and `.dark` set, one of them transparent in part.
const SHADCN = `
  @import "tailwindcss";
  @custom-variant dark (&:is(.dark *));
  @theme inline {
    --color-primary: var(--primary);
    --color-border: var(--border);
    --radius-md: calc(var(--radius) * 0.8);
    --radius-lg: var(--radius);
    --radius-xl: calc(var(--radius) + 4px);
  }
  :root { --primary: oklch(0.205 0 0); --border: oklch(0.922 0 0); --radius: 0.625rem; }
  .dark { --primary: oklch(0.922 0 0); --border: oklch(1 0 0 / 10%); }`

async function compiled(css: string, className: string) {
  const compiler = createCompiler(await loadTheme(css, process.cwd()))
  const source = `import { View } from '@hozo/core'
export const Box = () => <View className="${className}" />`
  return {
    web: compiler.compile(source)[0]?.css ?? '',
    native: compiler.compileNative(source)[0]?.styles ?? '',
  }
}

test('a colour the root and the dark selector set reaches React Native', async () => {
  const { native } = await compiled(SHADCN, 'bg-primary')
  assert.match(native, /hozo0: \{\s*backgroundColor: '#171717'/)
  assert.match(native, /hozo0_dark: \{\s*backgroundColor: '#e5e5e5'/)
  // Transparent in part, and still so on React Native.
  const border = await compiled(SHADCN, 'border-border')
  assert.match(border.native, /hozo0_dark: \{\s*borderColor: '#ffffff1a'/)
})

test('a dark half that points at a switched variable takes its dark value', async () => {
  // How `@hozo/ui`'s tokens are given a shadcn/ui project's colours.
  const css = `${SHADCN}
    @theme { --color-panel: var(--primary); --color-panel--dark: var(--primary); }`
  const { native } = await compiled(css, 'bg-panel')
  assert.match(native, /hozo0: \{\s*backgroundColor: '#171717'/)
  assert.match(native, /hozo0_dark: \{\s*backgroundColor: '#e5e5e5'/)
})

test('a dark half written the same as the light one is still a dark half', async () => {
  const theme = await loadTheme(
    '@import "tailwindcss"; @theme { --color-mark: #fff; --color-mark--dark: #fff; }',
    process.cwd(),
  )
  assert.equal(theme.colors.find((color) => color.token === 'mark')?.dark?.hex, '#ffffff')
})

test('an opacity modifier takes its share of a transparent colour', async () => {
  const { native } = await compiled(SHADCN, 'bg-border/50')
  assert.match(native, /hozo0_dark: \{\s*backgroundColor: 'rgba\(255, 255, 255, 0\.05\d*\)'/)
})

test('on the Web the variable changes, so no dark rule is written', async () => {
  const { web } = await compiled(SHADCN, 'bg-primary')
  assert.match(web, /background-color: var\(--primary\)/)
  assert.doesNotMatch(web, /\.dark|prefers-color-scheme/)
})

test('a radius worked out from a root variable is the same on both platforms', async () => {
  for (const [name, px] of [
    ['md', 8],
    ['lg', 10],
    ['xl', 14],
  ]) {
    const { web, native } = await compiled(SHADCN, `rounded-${name}`)
    assert.match(web, new RegExp(`border-radius: ${px}px`), `${name}`)
    assert.match(native, new RegExp(`borderRadius: ${px},`), `${name}`)
  }
})

test('a colour written as channels inside hsl() is read too', async () => {
  const { native } = await compiled(
    `@import "tailwindcss";
     @theme { --color-primary: hsl(var(--primary)); }
     :root { --primary: 0 100% 50%; }`,
    'bg-primary',
  )
  assert.match(native, /backgroundColor: '#ff0000'/)
})

test('a project shadow keeps every letter of its value', async () => {
  const theme = await loadTheme(
    '@import "tailwindcss"; @theme { --shadow-well: inset 0 1px  2px slategray; }',
    process.cwd(),
  )
  assert.equal(
    theme.shadows?.find((shadow) => shadow.name === 'well')?.value,
    'inset 0 1px 2px slategray',
  )
})

test('only the root counts, and a dark rule is known however it is written', () => {
  const { light, dark } = readRootVariables([
    `:root { --a: 1; --b: 1 } @layer base { :root { --c: 1 } }
     .card { --a: 2 } @media print { :root { --a: 3 } } @media (width > 40rem) { :root { --a: 4 } }`,
    `.dark { --a: dark } [data-theme="dark"] { --b: dark }
     @media (prefers-color-scheme: dark) { :root { --c: dark } }
     :root { @variant dark { --d: dark } } .dark .card { --a: 5 }`,
  ])
  assert.deepEqual(
    [...light],
    [
      ['--a', '1'],
      ['--b', '1'],
      ['--c', '1'],
    ],
  )
  assert.deepEqual(
    [...dark],
    [
      ['--a', 'dark'],
      ['--b', 'dark'],
      ['--c', 'dark'],
      ['--d', 'dark'],
    ],
  )
})
