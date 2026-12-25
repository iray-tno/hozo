// A Canvas' tab stops are clipped controls, so their own ring cannot be seen.
// The shared demo draws one in the picture from `onActiveChange`: this presses
// Tab in Chrome and looks for its pixels. `check-appearance.mjs` holds the
// story's missing `:focus-visible` rule on the strength of it.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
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
if (process.env.CI) assert.ok(executablePath, 'CI requires Canvas focus browser coverage')

/** The left and right of the ring's pixels (#0f172a), or nothing. */
const ring = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const { width, height } = canvas
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height)
    const columns = []
    for (let at = 0; at < data.length; at += 4)
      if (data[at] === 0x0f && data[at + 1] === 0x17 && data[at + 2] === 0x2a)
        columns.push((at / 4) % width)
    return columns.length > 0 ? [Math.min(...columns), Math.max(...columns)] : undefined
  })

test('Tab draws a ring around the shape it reached, and leaving takes it away', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {CanvasDemo} from './examples/showcase/src/canvas.tsx';
      createRoot(document.querySelector('#root')).render(React.createElement(CanvasDemo));`,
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
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent('<!doctype html><div id="root"></div>')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const focused = (label) =>
      page.waitForFunction((text) => document.activeElement.textContent === text, label)
    const settle = () =>
      page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50))))
    await page.getByRole('button', { name: 'Mon, 12 kilometres' }).waitFor({ state: 'attached' })
    await settle()
    assert.equal(await ring(page), undefined)

    await page.keyboard.press('Tab')
    await focused('Mon, 12 kilometres')
    await settle()
    const [left, right] = await ring(page)
    assert.ok(left >= 14 && right <= 62, `Monday's bar is 20 to 56, the ring ${left} to ${right}`)

    for (let i = 0; i < 5; i++) await page.keyboard.press('Tab')
    await focused('Target, 20 kilometres')
    await settle()
    const line = await ring(page)
    assert.ok(line[0] < 14 && line[1] > 260, `the target line spans the picture, the ring ${line}`)

    await page.evaluate(() => document.activeElement.blur())
    await settle()
    assert.equal(await ring(page), undefined)
  } finally {
    await browser.close()
  }
})
