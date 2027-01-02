// The ring `@hozo/canvas` draws around the shape Tab has reached. Its control is
// clipped, so the browser's own ring is never on screen; what a person sees is
// pixels, and only a browser says which.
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
if (process.env.CI) assert.ok(executablePath, 'CI requires Canvas ring browser coverage')

/** The box around the ring's dark pixels, or nothing. */
const ring = (page, id) =>
  page.evaluate(async (testID) => {
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50)))
    const canvas = document.querySelector(`[data-testid="${testID}"]`)
    const { width, height } = canvas
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height)
    const xs = []
    const ys = []
    for (let at = 0; at < data.length; at += 4) {
      if (data[at] !== 0x0f || data[at + 1] !== 0x17 || data[at + 2] !== 0x2a) continue
      xs.push((at / 4) % width)
      ys.push(Math.floor(at / 4 / width))
    }
    return xs.length === 0
      ? undefined
      : [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  }, id)

test('Tab rings each shape in turn, a click rings none, and focusRing={false} draws nothing', {
  skip: !executablePath,
}, async () => {
  const bundle = await build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
      import {Canvas} from './packages/canvas/src/index.tsx';
      const h = React.createElement;
      const surface = (testID, props) => h(Canvas, {key: testID, testID, width: 200, height: 100, accessibilityLabel: testID, ...props},
        h(Canvas.Rect, {x: 20, y: 20, width: 40, height: 40, fill: '#2563eb', accessibilityLabel: testID + ' bar', onPress() {}}),
        h(Canvas.Path, {path: 'M100 20 L160 20 L130 60 Z', fill: '#2563eb', accessibilityLabel: testID + ' peak', onPress() {}}));
      createRoot(document.querySelector('#root')).render([surface('ringed'), surface('own', {focusRing: false}),
        h(Canvas, {key: 'moved', testID: 'moved', width: 200, height: 100, viewBox: [20, 10, 100, 50], accessibilityLabel: 'moved'},
          h(Canvas.Group, {transform: {translateX: 40, translateY: 20}},
            h(Canvas.Rect, {width: 20, height: 20, fill: '#2563eb', accessibilityLabel: 'moved bar', onPress() {}})))]);`,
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
    await page.setContent('<!doctype html><body style="margin:0"><div id="root"></div>')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    await page.getByRole('button', { name: 'moved bar' }).waitFor({ state: 'attached' })
    assert.equal(await ring(page, 'ringed'), undefined)

    await page.keyboard.press('Tab')
    assert.deepEqual(await ring(page, 'ringed'), [16, 16, 63, 63])
    await page.keyboard.press('Tab')
    const peak = await ring(page, 'ringed')
    assert.ok(peak[0] > 90 && peak[2] < 170, `the peak is 100 to 160, its ring ${peak}`)

    await page.keyboard.press('Tab')
    assert.equal(await ring(page, 'ringed'), undefined, 'focus has left this canvas')
    assert.equal(await ring(page, 'own'), undefined)

    // A camera zoomed in two times, as in the Viewport story: the ring is
    // around the shape where it is drawn, not where it is written.
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    assert.deepEqual(await ring(page, 'moved'), [36, 16, 83, 63])

    await page.mouse.click(40, 40)
    assert.equal(await ring(page, 'ringed'), undefined)
  } finally {
    await browser.close()
  }
})
