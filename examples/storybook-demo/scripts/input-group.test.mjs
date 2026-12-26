// #2930. What a press in the box focuses is the browser's to answer.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI requires InputGroup browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {InputGroup} from './packages/form/src/input-group.tsx'; import {useInputGroupField} from './packages/form/src/input-group-context.ts';
      const h = React.createElement;
      function Field({invalid = false, disabled = false, ...rest}) { const {inGroup, ...field} = useInputGroupField({invalid, disabled}); return h('input', {defaultValue: 'hozo', disabled, ...rest, ...field}) }
      const root = createRoot(document.querySelector('#root'));
      root.render(h(InputGroup, {className: (state) => state.focused ? 'box ring' : 'box'},
        h('span', {id: 'text'}, 'https://'), h(Field, {id: 'field'}), h('button', {id: 'copy'}, h('span', {id: 'icon'}, 'Copy'))));
      window.redraw = (field) => root.render(h(InputGroup, {className: 'plain'}, h(Field, {id: 'other', key: 'other', ...field})));`,
      resolveDir: root,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    alias: {
      react: path.dirname(require.resolve('react/package.json')),
      'react-dom': path.dirname(require.resolve('react-dom/package.json')),
    },
  })
  script = bundle.outputFiles[0].text
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
})
after(async () => {
  await browser?.close()
})

const now = (page) =>
  page.evaluate(() => [document.activeElement.id, document.querySelector('.box').className])

test('a press on text focuses the field and keeps it; a press on a button is its own', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: script })
    await page.waitForSelector('#field')
    await page.click('#text')
    assert.deepEqual(await now(page), ['field', 'box ring'])
    await page.evaluate(() => {
      window.blurs = 0
      document.querySelector('#field').addEventListener('blur', () => window.blurs++)
    })
    await page.click('#text')
    assert.equal(await page.evaluate(() => window.blurs), 0)
    // The button has a ring of its own, so the box gives its up.
    await page.click('#icon')
    assert.deepEqual(await now(page), ['copy', 'box'])
    await page.keyboard.press('Shift+Tab')
    assert.deepEqual(await now(page), ['field', 'box ring'])
  } finally {
    await page.close()
  }
})

test('the box says the state of its field, for a class string to select on', {
  skip: !executablePath,
}, async () => {
  const page = await browser.newPage()
  const states = (field) =>
    page.evaluate(async (field) => {
      window.redraw(field)
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      return document
        .querySelector('.plain')
        .getAttributeNames()
        .filter((name) => name.startsWith('data-'))
    }, field)
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: script })
    assert.deepEqual(await states({}), [])
    await page.click('#other')
    assert.deepEqual(await states({}), ['data-hozo-focused'])
    assert.deepEqual(await states({ invalid: true }), ['data-hozo-focused', 'data-hozo-invalid'])
    assert.deepEqual(await states({ disabled: true }), ['data-hozo-disabled'])
  } finally {
    await page.close()
  }
})
