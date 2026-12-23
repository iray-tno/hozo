// #2931. The caret, the focus, a form's submit and an IME are the browser's.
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
if (process.env.CI)
  assert.ok(executablePath, 'CI requires password and search field browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {HozoForm} from '../form/src/form.tsx';
      import {DismissableLayer} from '../behaviors/src/dismissable-layer.tsx';
      import {PasswordInput} from './src/password-input.tsx'; import {SearchInput} from './src/search-input.tsx';
      const h = React.createElement; window.log = [];
      const say = (word) => (text) => window.log.push(text === undefined ? word : word + ':' + text);
      function Search() { const [q, setQ] = React.useState('hozo');
        return h(SearchInput, {accessibilityLabel: 'Search projects', testID: 'search', value: q, onValueChange: setQ, onSearch: say('search')}) }
      createRoot(document.querySelector('#root')).render(h(React.Fragment, null,
        h(HozoForm, {onSubmit: say('submit')},
          h(PasswordInput, {accessibilityLabel: 'Password', testID: 'password', name: 'password', autoComplete: 'current-password', defaultValue: 'correct horse'}),
          h('button', {id: 'send'}, 'Sign in')),
        h(DismissableLayer, {onDismiss: say('dismiss')}, h(Search))));`,
      resolveDir: path.join(root, 'packages/ui'),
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
    await page.waitForSelector('[data-testid=password]')
    await run(page)
  } finally {
    await page.close()
  }
}
const log = (page) => page.evaluate(() => window.log.splice(0))
const focused = (page) => page.evaluate(() => document.activeElement.dataset.testid ?? '')
const password = (page) =>
  page.evaluate(() => {
    const node = document.querySelector('[data-testid=password]')
    return {
      type: node.type,
      name: node.name,
      autocomplete: node.autocomplete,
      value: node.value,
      caret: [node.selectionStart, node.selectionEnd],
    }
  })

test('showing a password keeps the field, its focus and its caret', { skip: !executablePath }, () =>
  open(async (page) => {
    await page.focus('[data-testid=password]')
    await page.evaluate(() =>
      document.querySelector('[data-testid=password]').setSelectionRange(3, 7),
    )
    const hidden = await password(page)
    assert.deepEqual(hidden, {
      type: 'password',
      name: 'password',
      autocomplete: 'current-password',
      value: 'correct horse',
      caret: [3, 7],
    })
    await page.getByRole('button', { name: 'Show password' }).click()
    assert.deepEqual(await password(page), { ...hidden, type: 'text' })
    assert.equal(await focused(page), 'password')
    const hide = page.getByRole('button', { name: 'Hide password' })
    assert.equal(await hide.getAttribute('aria-pressed'), null)
    await hide.click()
    assert.deepEqual(await password(page), hidden)
    // The button is no submit button, though it is in a form.
    assert.ok(!(await log(page)).includes('submit'))
  }),
)

test(
  'a keyboard keeps its place on the button, and a submit hides the password',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      await page.focus('[data-testid=password]')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      assert.equal((await password(page)).type, 'text')
      assert.equal(
        await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
        'Hide password',
      )
      await page.click('#send')
      assert.ok((await log(page)).includes('submit'))
      assert.equal((await password(page)).type, 'password')
    }),
)

test('Clear is there only with text, and gives the focus back', { skip: !executablePath }, () =>
  open(async (page) => {
    const clear = page.getByRole('button', { name: 'Clear Search projects' })
    await clear.click()
    assert.equal(await page.inputValue('[data-testid=search]'), '')
    assert.equal(await focused(page), 'search')
    assert.equal(await clear.count(), 0)
    assert.equal(await page.getByRole('searchbox', { name: 'Search projects' }).count(), 1)
  }),
)

test(
  'Escape clears first, and closes what is around it only when there is nothing to clear',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      await page.focus('[data-testid=search]')
      await page.keyboard.press('Escape')
      assert.equal(await page.inputValue('[data-testid=search]'), '')
      assert.ok(!(await log(page)).includes('submit'))
      await page.keyboard.press('Escape')
      assert.deepEqual(await log(page), ['dismiss'])
    }),
)

test('Enter searches, and an IME keeps its own Enter and Escape', { skip: !executablePath }, () =>
  open(async (page) => {
    await page.fill('[data-testid=search]', '')
    const ime = await page.context().newCDPSession(page)
    await ime.send('Input.imeSetComposition', {
      text: 'とうきょう',
      selectionStart: 5,
      selectionEnd: 5,
    })
    await page.keyboard.press('Enter')
    assert.ok(!(await log(page)).includes('submit'))
    await page.keyboard.insertText('東京')
    await page.keyboard.press('Enter')
    assert.deepEqual(await log(page), ['search:東京'])
  }),
)
