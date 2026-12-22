// An IME takes Enter to accept what it is converting. The browser says so with
// `isComposing`, and a field that answers that Enter submits half a word.
// Asked of Chrome with a real composition, started over the DevTools protocol.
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
if (process.env.CI) assert.ok(executablePath, 'CI requires IME browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {HozoTextInput} from './packages/primitives/src/text-input.ts';
      import {hozoTextInputDomProps} from './packages/primitives/src/generated/text-input-dom-props.ts';
      import {Combobox} from './packages/patterns/src/combobox.tsx';
      const h = React.createElement; window.log = [];
      const submit = (id) => (event) => window.log.push(id + ':' + event.nativeEvent.text);
      createRoot(document.querySelector('#root')).render(h(React.Fragment, null,
        h(HozoTextInput, {id: 'runtime', onSubmitEditing: submit('runtime')}),
        h('input', {id: 'compiled', ...hozoTextInputDomProps({onSubmitEditing: submit('compiled')})}),
        h(Combobox, {accessibilityLabel: 'City', options: [{value: 'tokyo', label: '東京'}, {value: 'kyoto', label: '京都'}],
          onValueChange: (value) => window.log.push('combobox:' + value)})));`,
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

async function field(selector, run) {
  const page = await browser.newPage()
  try {
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: script })
    await page.focus(selector)
    const ime = await page.context().newCDPSession(page)
    await run(page, (text) =>
      ime.send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      }),
    )
  } finally {
    await page.close()
  }
}
const log = (page) => page.evaluate(() => window.log)

for (const id of ['runtime', 'compiled']) {
  test(
    `${id} TextInput: Enter that accepts a conversion does not submit`,
    {
      skip: !executablePath,
    },
    () =>
      field(`#${id}`, async (page, compose) => {
        await compose('とうきょう')
        await page.keyboard.press('Enter')
        assert.deepEqual(await log(page), [])
        await page.keyboard.insertText('東京')
        await page.keyboard.press('Enter')
        assert.deepEqual(await log(page), [`${id}:東京`])
      }),
  )
}

test('Combobox: the IME keeps its arrows and its Enter', { skip: !executablePath }, () =>
  field('[role=combobox]', async (page, compose) => {
    const active = () =>
      page.evaluate(() =>
        document.querySelector('[role=combobox]').getAttribute('aria-activedescendant'),
      )
    await compose('京')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    assert.equal(await active(), null)
    assert.deepEqual(await log(page), [])
    await page.keyboard.insertText('京')
    await page.keyboard.press('ArrowDown')
    assert.notEqual(await active(), null)
    await page.keyboard.press('Enter')
    assert.equal((await log(page)).length, 1)
  }),
)
