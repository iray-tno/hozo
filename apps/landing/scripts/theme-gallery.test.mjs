// Verifies every `@hozo/ui` gallery theme file:
// - each is one standalone CSS file setting only variables declared in
//   `packages/ui/src/theme.css`, with every colour paired light and `--dark`;
// - `src/themes/resolved-themes.ts` matches `@hozo/tailwind`'s resolution;
// - every theme compiles cleanly for both the Web and React Native.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '@hozo/compiler'
import { loadProjectTheme } from '@hozo/tailwind'
import {
  renderResolvedThemesModule,
  resolveGalleryThemes,
  THEME_CATALOG,
} from './theme-gallery-tokens.mjs'

const landingRoot = fileURLToPath(new URL('../', import.meta.url))
const themesDir = path.join(landingRoot, 'src', 'themes')
const baseThemeCss = readFileSync(
  fileURLToPath(new URL('../../../packages/ui/src/theme.css', import.meta.url)),
  'utf8',
)

const BASE_TOKENS = new Set(
  [...baseThemeCss.matchAll(/--(?:color|radius|shadow)-hozo-[a-z0-9-]+(?=:)/g)].map((m) => m[0]),
)

const SAMPLE_SOURCE = `import { Text, View } from '@hozo/core'
export const Sample = () => (
  <View className="bg-hozo-surface border border-hozo-border rounded-hozo-panel">
    <Text className="text-hozo-accent-text bg-hozo-accent-subtle">Gallery</Text>
    <View className="bg-hozo-accent">
      <Text className="text-hozo-on-accent">Action</Text>
    </View>
  </View>
)`

test('theme gallery ships six copyable CSS files that only set @hozo/ui theme.css variables', () => {
  const cssFiles = readdirSync(themesDir)
    .filter((name) => name.endsWith('.css'))
    .sort()
  const expectedFiles = THEME_CATALOG.map((entry) => entry.file).sort()
  assert.equal(THEME_CATALOG.length, 6)
  assert.deepEqual(cssFiles, expectedFiles)

  for (const entry of THEME_CATALOG) {
    const css = readFileSync(path.join(themesDir, entry.file), 'utf8').replaceAll('\r\n', '\n')
    assert.match(css, /^@import "tailwindcss";$/m, `${entry.file} must import tailwindcss`)
    assert.match(
      css,
      /^@import "@hozo\/ui\/theme\.css";$/m,
      `${entry.file} must import @hozo/ui/theme.css`,
    )
    assert.match(css, /^@theme \{$/m, `${entry.file} must declare an @theme block`)
    // Only `@import` and `@theme` — no arbitrary CSS selectors or rules.
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '').trim()
    const stripped = withoutComments
      .replace(/^@import "tailwindcss";\s*/m, '')
      .replace(/^@import "@hozo\/ui\/theme\.css";\s*/m, '')
      .replace(/^@theme \{[\s\S]*\}$/m, '')
      .trim()
    assert.equal(stripped, '', `${entry.file} must contain only @import and @theme declarations`)

    const declared = [...withoutComments.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1])
    assert.ok(declared.length > 0, `${entry.file} must override theme variables`)
    const declaredSet = new Set(declared)
    for (const token of declared) {
      assert.ok(
        BASE_TOKENS.has(token),
        `${entry.file} sets unknown token ${token} not declared in packages/ui/src/theme.css`,
      )
      if (token.startsWith('--color-hozo-') && !token.endsWith('--dark')) {
        assert.ok(
          declaredSet.has(`${token}--dark`),
          `${entry.file} sets ${token} without ${token}--dark`,
        )
      }
      if (token.startsWith('--color-hozo-') && token.endsWith('--dark')) {
        const light = token.slice(0, -'--dark'.length)
        assert.ok(declaredSet.has(light), `${entry.file} sets ${token} without ${light}`)
      }
    }
  }
})

test('resolved-themes.ts is up to date with src/themes/*.css', async () => {
  const themes = await resolveGalleryThemes()
  const expected = renderResolvedThemesModule(themes).replaceAll('\r\n', '\n')
  const actual = readFileSync(path.join(themesDir, 'resolved-themes.ts'), 'utf8').replaceAll(
    '\r\n',
    '\n',
  )
  assert.equal(
    actual,
    expected,
    'run `node apps/landing/scripts/theme-gallery-tokens.mjs` to update resolved-themes.ts',
  )
})

test('every gallery theme compiles cleanly for Web and React Native with distinct light and dark accents', async () => {
  const webAccents = new Set()
  const nativeAccents = new Set()
  for (const entry of THEME_CATALOG) {
    const cssPath = path.join(themesDir, entry.file)
    const theme = await loadProjectTheme(landingRoot, { css: cssPath })
    const compiler = createCompiler(theme, ['@hozo/core'])
    const [web] = compiler.compile(SAMPLE_SOURCE)
    const [native] = compiler.compileNative(SAMPLE_SOURCE)

    assert.deepEqual(web.diagnostics, [], `${entry.file} produced Web diagnostics`)
    assert.deepEqual(native.diagnostics, [], `${entry.file} produced Native diagnostics`)

    const accentMatch = web.css.match(/--color-hozo-accent:\s*([^;]+);/)
    assert.ok(accentMatch, `${entry.file} missing --color-hozo-accent in Web CSS`)
    assert.match(web.css, /--color-hozo-accent--dark:/, `${entry.file} missing dark accent on Web`)
    webAccents.add(accentMatch[1].trim())

    assert.match(native.styles, /_dark:\s*\{/, `${entry.file} missing dark styles on Native`)
    const bgMatch = native.styles.match(/backgroundColor:\s*'([^']+)'/)
    assert.ok(bgMatch, `${entry.file} missing resolved backgroundColor on Native`)
    nativeAccents.add(`${entry.id}:${native.styles}`)
  }
  assert.equal(webAccents.size, THEME_CATALOG.length, 'each theme must have a distinct accent')
  assert.equal(nativeAccents.size, THEME_CATALOG.length)
})
