// #2929. Where focus starts, what Escape does and what a press on the scrim
// does are the browser's to answer, so they are asked of a real one.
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
if (process.env.CI) assert.ok(executablePath, 'CI requires AlertDialog browser coverage')

let browser
let script
before(async () => {
  if (!executablePath) return
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {AlertDialog} from './packages/patterns/src/alert-dialog.tsx';
      const fixture = createRoot(document.querySelector('#root'));
      window.log = [];
      window.render = (open) => fixture.render(React.createElement(AlertDialog, {
        open, title: 'Delete?', description: 'For good.', confirmLabel: 'Delete',
        className: 'layer', panelClassName: 'panel',
        onCancel: () => window.log.push('cancel'),
        onConfirm: () => { window.log.push('confirm'); return new Promise((resolve, reject) => { window.resolve = resolve; window.reject = reject }) },
      }, React.createElement('input', {id: 'field'})));`,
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

/** The panel scrolls and has a field, either of which a browser may focus first. */
const CSS = `.layer{box-sizing:border-box;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;border:0;padding:80px}
.panel{height:60px;overflow-y:auto}`

async function opened(run) {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } })
  try {
    await page.setContent(
      `<!doctype html><style>${CSS}</style><button id="opener">Open</button><div id="root"></div>`,
    )
    await page.addScriptTag({ content: script })
    await page.focus('#opener')
    await page.evaluate(() => window.render(true))
    await page.waitForFunction(() => document.querySelector('dialog')?.open === true)
    await run(page)
  } finally {
    await page.close()
  }
}
const focus = (page) =>
  page.evaluate(() => document.activeElement?.className || document.activeElement?.textContent)
const log = (page) => page.evaluate(() => window.log)

test(
  'focus starts on the safe button, and goes back to the opener',
  {
    skip: !executablePath,
  },
  () =>
    opened(async (page) => {
      assert.equal(await focus(page), 'Cancel')
      await page.keyboard.press('Enter')
      assert.deepEqual(await log(page), ['cancel'])
      await page.evaluate(() => window.render(false))
      await page.waitForFunction(() => document.querySelector('dialog')?.open === false)
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'opener')
    }),
)

test('Escape declines, and a press on the scrim does nothing', { skip: !executablePath }, () =>
  opened(async (page) => {
    await page.mouse.click(10, 10)
    assert.deepEqual(await log(page), [])
    await page.keyboard.press('Escape')
    assert.deepEqual(await log(page), ['cancel'])
  }),
)

// The browser closes a dialog on the second Escape in a row whatever its
// `cancel` event was told, so one is not enough to ask with.
test(
  'while a confirmation is carried out Escape does nothing, and focus stays inside',
  {
    skip: !executablePath,
  },
  () =>
    opened(async (page) => {
      await page.getByRole('button', { name: 'Delete' }).dblclick()
      await page.waitForFunction(() => document.activeElement?.className === 'panel')
      // Focus on the page, as a press beside the panel leaves it.
      await page.mouse.click(10, 10)
      for (let press = 0; press < 3; press++) await page.keyboard.press('Escape')
      assert.deepEqual(await log(page), ['confirm'])
      assert.equal(await page.evaluate(() => document.querySelector('dialog').open), true)

      await page.evaluate(() => window.reject(new Error('offline')))
      await page.waitForFunction(() => document.activeElement?.textContent === 'Delete')
      await page.keyboard.press('Escape')
      assert.deepEqual(await log(page), ['confirm', 'cancel'])
    }),
)
