// The theming guide says what a stylesheet does. This compiles the stylesheet
// it shows, so the guide cannot promise something the compiler stopped doing.
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '@hozo/compiler'
import { loadProjectTheme } from '@hozo/tailwind'

const root = fileURLToPath(new URL('../', import.meta.url))
const guide = readFileSync(path.join(root, 'src/content/docs/docs/guides/theming.md'), 'utf8')
const blocks = [...guide.replaceAll('\r\n', '\n').matchAll(/^```css.*\n([\s\S]*?)^```$/gm)].map(
  ([, css]) => css,
)

const SOURCE = `import { Text, View } from '@hozo/core'
export const A = () => (
  <View className="bg-hozo-accent rounded-hozo-control">
    <Text className="text-brand">x</Text>
  </View>
)`

// `name` keeps the files apart: a loaded theme is cached by its path.
async function compiled(name, css) {
  const file = path.join(root, `src/styles/.theming-${name}-${process.pid}.css`)
  writeFileSync(file, css)
  try {
    const compiler = createCompiler(await loadProjectTheme(root, { css: file }), ['@hozo/core'])
    return {
      web: compiler.compile(SOURCE)[0].css,
      native: compiler.compileNative(SOURCE)[0].styles,
    }
  } finally {
    rmSync(file, { force: true })
  }
}

test('the theme in the guide replaces a token, light and dark, on both platforms', async () => {
  const [theme, brand] = blocks
  const { web, native } = await compiled('system', theme + brand)
  assert.match(web, /--color-hozo-accent: var\(--color-emerald-700\)/)
  assert.match(web, /--color-hozo-accent--dark: var\(--color-emerald-400\)/)
  assert.match(web, /border-radius: 4px/)
  assert.match(web, /prefers-color-scheme: dark[\s\S]*var\(--color-brand--dark\)/)
  assert.match(native, /borderRadius: 4/)
  assert.match(native, /_dark: \{\s*color: /)
})

test('its custom variant puts the dark tokens behind the selector', async () => {
  assert.equal(blocks.length, 3)
  const { web } = await compiled('switch', blocks.join('\n'))
  assert.doesNotMatch(web, /prefers-color-scheme/)
  assert.match(web, /:where\(\[data-theme=dark\][^{]*\{[^}]*var\(--color-hozo-accent--dark\)/)
})
