// #2927. A rule has a length only where something gives it one, and what does
// for an upright rule is stretching: a height from anywhere else turns that
// off. On the Web Tailwind's preflight sets one, and on Native the primitive
// does. So the length is asked of a browser and of the compiled styles.
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCompiler } from '@hozo/compiler'
import { loadTheme, tailwindPackageDir } from '@hozo/tailwind'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { compile } from 'tailwindcss'
import { evaluate, executablePath, launchCallerBrowser } from './caller-composition-harness.mjs'

const uiRoot = fileURLToPath(new URL('../../../packages/ui/', import.meta.url))
const separatorFile = path.join(uiRoot, 'src/separator.tsx')

test('an upright Separator is as tall as its row under preflight', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    entryPoints: [separatorFile],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react/*', '@hozo/*'],
  })
  const file = new URL(`./.separator-${process.pid}.mjs`, import.meta.url)
  writeFileSync(file, bundle.outputFiles[0].text)
  let Separator
  try {
    ;({ Separator } = await import(file.href))
  } finally {
    rmSync(file, { force: true })
  }
  const rule = (props) => renderToStaticMarkup(createElement(Separator, props))
  const html = `<div style="display:flex;height:40px">${rule({ orientation: 'vertical' })}</div>
    <div style="width:200px">${rule({})}</div>`
  const tailwind = tailwindPackageDir(uiRoot)
  const css = (
    await compile(
      `@import "tailwindcss"; ${readFileSync(path.join(uiRoot, 'src/theme.css'), 'utf8')}`,
      {
        base: uiRoot,
        loadStylesheet: async (id, base) => {
          const name = id === 'tailwindcss' ? 'index.css' : id
          return { path: name, base, content: readFileSync(path.join(tailwind, name), 'utf8') }
        },
      },
    )
  ).build(html.match(/class="[^"]*"/g).flatMap((list) => list.slice(7, -1).split(' ')))
  const browser = await launchCallerBrowser()
  try {
    const page = await browser.newPage()
    await page.setContent(`<!doctype html><style>${css}</style>${html}`)
    assert.deepEqual(
      await page.evaluate(() =>
        [...document.querySelectorAll('hr')].map((rule) => {
          const { width, height } = rule.getBoundingClientRect()
          return [width, height]
        }),
      ),
      [
        [1, 40],
        [200, 1],
      ],
    )
  } finally {
    await browser.close()
  }
})

test('an upright Separator has no height of its own on Native, which would stop it stretching', async () => {
  const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', uiRoot)
  const [native] = createCompiler(theme).compileNative(readFileSync(separatorFile, 'utf8'))
  const styleOf = (orientation) => {
    const tree = evaluate(`const hozoStyles = ${native.styles}; module.exports = (${native.jsx})`, {
      h: (_type, props) => props,
      View: 'View',
      orientation,
      className: undefined,
      rest: {},
      hozoClasses: () => undefined,
      __hozoDark: false,
    })
    return Object.assign({}, ...[tree.style].flat(Number.POSITIVE_INFINITY).filter(Boolean))
  }
  const upright = styleOf('vertical')
  assert.equal(upright.height, 'auto')
  assert.equal(upright.width, 1)
  assert.equal(upright.alignSelf, 'stretch')
  const across = styleOf('horizontal')
  assert.equal(across.height, 1)
  assert.equal(across.width, '100%')
})
