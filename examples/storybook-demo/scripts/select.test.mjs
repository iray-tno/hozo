// #2933. Focus, the keys and what a form submits are the browser's to answer.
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
if (process.env.CI) assert.ok(executablePath, 'CI requires Select browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {HozoForm} from './packages/form/src/form.tsx'; import {HozoField} from './packages/form/src/field.tsx';
      import {DismissableLayer} from './packages/behaviors/src/dismissable-layer.tsx';
      import {Select} from './packages/patterns/src/select.tsx';
      const h = React.createElement; window.log = []; const say = (word) => window.log.push(word);
      const options = [
        {value: 'none', label: 'None', disabled: true},
        {label: 'Asia', options: [{value: 'ja', label: 'Japanese', description: 'Nihongo'}, {value: 'ko', label: 'Korean'}]},
        {label: 'Europe', options: [{value: 'fr', label: 'French', disabled: true}, {value: 'it', label: 'Italian'},
          ...Array.from({length: 20}, (_, at) => ({value: 'x' + at, label: 'Extra ' + at}))]},
      ];
      function App() {
        const [error, setError] = React.useState();
        window.setError = setError;
        return h(DismissableLayer, {onDismiss: () => say('dismiss')},
          h(HozoForm, {onSubmit: () => say('submit')},
            h(HozoField, {label: 'Language', description: 'For the menus', required: true, error}, (control) =>
              h(Select, {...control, options, name: 'lang', placeholder: 'Choose', listClassName: 'list', onValueChange: say})),
            h('button', {id: 'after'}, 'Send'))) }
      createRoot(document.querySelector('#root')).render(h(App));`,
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
    await page.setContent(
      '<!doctype html><style>.list{max-height:120px;overflow-y:auto}</style><div id="root"></div>',
    )
    await page.addScriptTag({ content: script })
    await page.focus('[role=combobox]')
    await run(page)
  } finally {
    await page.close()
  }
}
const now = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('[role=combobox]')
    const active = box.getAttribute('aria-activedescendant')
    return [
      box.getAttribute('aria-expanded') === 'true',
      active && document.getElementById(active).textContent,
      new FormData(document.querySelector('form')).get('lang'),
      document.activeElement === box,
    ]
  })
const log = (page) => page.evaluate(() => window.log.splice(0))

test(
  'the keys open, move and choose, and focus never leaves the button',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      await page.keyboard.press('Space')
      assert.deepEqual(await now(page), [true, 'Japanese Nihongo', '', true])
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      assert.deepEqual(await now(page), [true, 'Italian', '', true], 'French is disabled')
      await page.keyboard.press('Enter')
      assert.deepEqual(await now(page), [false, null, 'it', true])
      assert.deepEqual(await log(page), ['it'], 'Enter did not submit the form')
      // It opens where the choice is.
      await page.keyboard.press('ArrowDown')
      assert.deepEqual(await now(page), [true, 'Italian', 'it', true])
      await page.keyboard.press('End')
      const inside = await page.evaluate(() => {
        const list = document.querySelector('.list').getBoundingClientRect()
        const active = document
          .querySelector('[role=combobox]')
          .getAttribute('aria-activedescendant')
        const row = document.getElementById(active).getBoundingClientRect()
        return row.top >= list.top - 1 && row.bottom <= list.bottom + 1
      })
      assert.ok(inside, 'the list did not scroll to the active option')
    }),
)

test(
  'Escape closes the list without choosing, and not what is around it',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Escape')
      assert.deepEqual(await now(page), [false, null, '', true])
      assert.deepEqual(await log(page), [])
      await page.keyboard.press('Escape')
      assert.deepEqual(await log(page), ['dismiss'])
    }),
)

test(
  'Tab chooses the active option and moves on; leaving another way does not choose',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Tab')
      assert.deepEqual(await now(page), [false, null, 'ja', false])
      assert.equal(await page.evaluate(() => document.activeElement.id), 'after')
      await page.focus('[role=combobox]')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      await page.focus('#after')
      assert.deepEqual(await now(page), [false, null, 'ja', false])
    }),
)

test('typing finds an option, open or closed', { skip: !executablePath }, () =>
  open(async (page) => {
    await page.keyboard.type('ko')
    assert.deepEqual(await now(page), [true, 'Korean', '', true])
    await page.keyboard.press('Enter')
    assert.deepEqual(await log(page), ['ko'])
    await page.keyboard.type('extra 1')
    assert.deepEqual(await now(page), [true, 'Extra 1', 'ko', true], 'a space is part of the word')
  }),
)

test(
  'a mouse opens, chooses and closes, and a disabled option does nothing',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      const field = page.getByRole('combobox', { name: 'Language' })
      await field.click()
      await page.getByRole('option', { name: 'None' }).click({ force: true })
      assert.equal((await now(page))[0], true)
      await page.getByRole('option', { name: 'Korean' }).click()
      assert.deepEqual(await now(page), [false, null, 'ko', true])
      await field.click()
      assert.equal((await now(page))[0], true)
      await field.click()
      assert.equal((await now(page))[0], false)
    }),
)

test(
  'in a Field it is named, described, required and marked wrong',
  {
    skip: !executablePath,
  },
  () =>
    open(async (page) => {
      await page.evaluate(() => window.setError('Choose a language.'))
      await page.getByRole('alert').waitFor()
      const said = await page.getByRole('combobox', { name: 'Language' }).evaluate((box) => ({
        described: box
          .getAttribute('aria-describedby')
          .split(' ')
          .map((id) => document.getElementById(id).textContent),
        invalid: box.getAttribute('aria-invalid'),
        required: box.getAttribute('aria-required'),
      }))
      assert.deepEqual(said, {
        described: ['Choose a language.', 'For the menus'],
        invalid: 'true',
        required: 'true',
      })
      await page.click('#after')
      assert.deepEqual(await log(page), [], 'the form submitted past an error')
      assert.equal((await now(page))[3], true, 'and the field did not take the focus')
      assert.equal(await page.getByRole('group').count(), 0)
      await page.keyboard.press('ArrowDown')
      const asia = page.getByRole('group', { name: 'Asia' })
      // The list is hidden until its place is known, which is after the key.
      await asia.waitFor()
      assert.equal(await asia.getByRole('option').count(), 2)
    }),
)
