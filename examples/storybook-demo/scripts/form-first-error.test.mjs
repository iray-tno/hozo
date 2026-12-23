// Where focus is after a submission. Focus is the browser's, so this needs one.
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
if (process.env.CI) assert.ok(executablePath, 'CI requires form focus browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      // Two fields and a press through the hook, which is how a `Button` submits.
      // `window.mode` picks what the application does with a wrong answer.
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {HozoForm, useFormSubmit} from './src/form.tsx';
      const h = React.createElement; window.calls = 0;
      function Send() { return h('button', {type: 'button', id: 'send', onClick: useFormSubmit()}, 'Send') }
      function App({mode}) {
        const [name, setName] = React.useState(''); const [city, setCity] = React.useState('');
        const [shown, setShown] = React.useState(mode === 'marked');
        const bad = (value) => shown && !value ? true : undefined;
        const onSubmit = () => { window.calls += 1;
          if (mode === 'late') { setTimeout(() => setShown(true), 50); return }
          setShown(true);
          if (mode === 'own') document.querySelector('#summary').focus() };
        return h(HozoForm, {onSubmit, focusInvalidOnSubmit: mode !== 'off'},
          h('div', {id: 'summary', tabIndex: -1}, 'Summary'),
          h('input', {id: 'name', value: name, onChange: (e) => setName(e.target.value), 'aria-invalid': bad(name)}),
          h('input', {id: 'city', value: city, onChange: (e) => setCity(e.target.value), 'aria-invalid': bad(city)}),
          h(Send), h('button', {id: 'real'}, 'Submit')) }
      createRoot(document.querySelector('#root')).render(
        h(React.StrictMode, null, h(App, {mode: window.mode})));`,
      resolveDir: path.join(root, 'packages/form'),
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

async function open(mode, run) {
  const page = await browser.newPage()
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.evaluate((value) => {
      window.mode = value
    }, mode)
    await page.addScriptTag({ content: script })
    await page.waitForSelector('#send')
    await run(page)
  } finally {
    await page.close()
  }
}
const focused = (page) => page.evaluate(() => document.activeElement.id)
const calls = (page) => page.evaluate(() => window.calls)
const marked = (page) => page.waitForSelector('#name[aria-invalid=true]')
const skip = !executablePath

for (const button of ['#send', '#real'])
  test(`the first press of ${button} reaches the first error it reveals`, { skip }, () =>
    open('normal', async (page) => {
      await page.click(button)
      await marked(page)
      assert.equal(await focused(page), 'name')
      assert.equal(await calls(page), 1)
      // The second is refused before `onSubmit`, as it always was.
      await page.click(button)
      assert.equal(await focused(page), 'name')
      assert.equal(await calls(page), 1)
    }),
  )

test('Enter in a later field goes back to the first error', { skip }, () =>
  open('normal', async (page) => {
    await page.fill('#city', 'Kyoto')
    await page.press('#city', 'Enter')
    await marked(page)
    assert.equal(await focused(page), 'name')
  }),
)

test('a submission that reveals nothing leaves focus alone, then and later', { skip }, () =>
  open('normal', async (page) => {
    await page.fill('#name', 'Ada')
    await page.fill('#city', 'Kyoto')
    await page.click('#send')
    assert.equal(await calls(page), 1)
    assert.equal(await focused(page), 'send')
    // Emptying a field marks it, and that was not a submission.
    await page.fill('#city', '')
    await page.waitForSelector('#city[aria-invalid=true]')
    await page.focus('#name')
    await page.fill('#name', '')
    await marked(page)
    assert.equal(await focused(page), 'name')
  }),
)

test('focus the application moved itself stays where it put it', { skip }, () =>
  open('own', async (page) => {
    await page.click('#send')
    await marked(page)
    assert.equal(await focused(page), 'summary')
  }),
)

test('an error that arrives later does not take focus from the person', { skip }, () =>
  open('late', async (page) => {
    await page.click('#send')
    await page.focus('#city')
    await marked(page)
    assert.equal(await focused(page), 'city')
  }),
)

test('a control already marked is focused without calling onSubmit', { skip }, () =>
  open('marked', async (page) => {
    await page.click('#send')
    assert.equal(await focused(page), 'name')
    assert.equal(await calls(page), 0)
  }),
)

test('focusInvalidOnSubmit={false} moves nothing', { skip }, () =>
  open('off', async (page) => {
    await page.click('#send')
    await marked(page)
    assert.equal(await focused(page), 'send')
    assert.equal(await calls(page), 1)
  }),
)
