// #3003. Where focus goes and what the keys do are the browser's to answer.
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
if (process.env.CI) assert.ok(executablePath, 'CI requires Combobox browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {Combobox} from './packages/patterns/src/combobox.tsx';
      const options = [{value: 'a', label: 'Ada'}, {value: 'b', label: 'Bo', disabled: true},
        {value: 'c', label: 'Cy'}, {value: 'd', label: 'Dee'}];
      function App() {
        const [value, setValue] = React.useState(['a']);
        window.value = value;
        return React.createElement(Combobox, {multiple: true, accessibilityLabel: 'Reviewers', options, value, onValueChange: setValue}) }
      createRoot(document.querySelector('#root')).render(React.createElement(App));`,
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

async function open(run) {
  const page = await browser.newPage()
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: script })
    await page.focus('[role=combobox]')
    await run(page)
  } finally {
    await page.close()
  }
}
const now = (page) =>
  page.evaluate(() => {
    const field = document.querySelector('[role=combobox]')
    const active = field.getAttribute('aria-activedescendant')
    return {
      value: window.value.join(''),
      text: field.value,
      open: field.getAttribute('aria-expanded') === 'true',
      active: active && document.getElementById(active).textContent,
      selected: [...document.querySelectorAll('[role=option][aria-selected=true]')]
        .map((option) => option.textContent)
        .join(' '),
      focused: document.activeElement === field,
    }
  })

test(
  'Enter chooses and takes away with the list open, and the highlight stays where it was',
  { skip: !executablePath },
  () =>
    open(async (page) => {
      await page.keyboard.type('cy')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      const chosen = { value: 'ac', text: '', open: true, active: 'Cy', selected: 'Ada Cy' }
      assert.deepEqual(await now(page), { ...chosen, focused: true })
      assert.equal(await page.getAttribute('[role=listbox]', 'aria-multiselectable'), 'true')
      await page.keyboard.press('Enter')
      assert.deepEqual(await now(page), { ...chosen, value: 'a', selected: 'Ada', focused: true })
      await page.keyboard.press('Escape')
      assert.equal((await now(page)).open, false)
    }),
)

test(
  'Backspace takes the last away from an empty field, says so, and not while it is held',
  { skip: !executablePath },
  () =>
    open(async (page) => {
      await page.keyboard.type('x')
      await page.keyboard.down('Backspace')
      await page.keyboard.down('Backspace')
      await page.keyboard.up('Backspace')
      assert.equal((await now(page)).value, 'a')
      await page.keyboard.press('Backspace')
      assert.equal((await now(page)).value, '')
      assert.equal(await page.textContent('[role=status]'), 'Ada removed')
      assert.equal(await page.locator('[role=list]').count(), 0)
    }),
)

test(
  'a remove button is reached before the field, and gives focus to it',
  { skip: !executablePath },
  () =>
    open(async (page) => {
      await page.keyboard.press('Shift+Tab')
      assert.equal(
        await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
        'Remove Ada',
      )
      await page.keyboard.press('Enter')
      const { value, focused } = await now(page)
      assert.deepEqual([value, focused], ['', true])
    }),
)
