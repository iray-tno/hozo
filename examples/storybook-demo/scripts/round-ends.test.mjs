// A round button at the end of a pill shares the centre of that end: as far
// from the side as from the top and the bottom. Its classes cannot say so,
// since the distance comes from the padding, the border and both heights.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'
import { buildFixture, openFixture } from './forced-colors.mjs'

const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI must measure the round ends in Chrome')

describe('@hozo/ui: a round button in the end of a pill', { skip: !executablePath }, () => {
  let browser
  let page
  before(async () => {
    const fixture = await buildFixture('scripts/round-ends-fixture.tsx')
    browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
    page = await openFixture(browser, fixture, 'light', 'none')
  })
  after(() => browser?.close())

  for (const direction of ['ltr', 'rtl'])
    test(`is centred in it, ${direction}`, async () => {
      const pills = await page.evaluate((direction) => {
        document.documentElement.dir = direction
        return [...document.querySelectorAll('[data-pill]')].map((root) => {
          const button = root.querySelector('button[aria-label^=Remove]')
          const pill = button.parentElement.getBoundingClientRect()
          const { left, right, top, bottom } = button.getBoundingClientRect()
          const side = direction === 'ltr' ? pill.right - right : left - pill.left
          const gaps = [side, top - pill.top, pill.bottom - bottom]
          // The cross is drawn, so its box is where it is seen.
          const cross = button
            .querySelector('.hozo-view, [aria-hidden] > *')
            .getBoundingClientRect()
          const off = [
            (cross.left + cross.right - left - right) / 2,
            (cross.top + cross.bottom - top - bottom) / 2,
          ]
          return { name: root.dataset.pill, gaps, off }
        })
      }, direction)
      assert.equal(pills.length, 5)
      const wrong = pills.filter(
        ({ gaps, off }) =>
          Math.max(...gaps) - Math.min(...gaps) > 0.5 || off.some((by) => Math.abs(by) > 0.5),
      )
      assert.deepEqual(wrong, [])
    })
})
