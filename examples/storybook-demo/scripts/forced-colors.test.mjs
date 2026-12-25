import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'
import {
  buildFixture,
  drawState,
  itemOf,
  openFixture,
  openReader,
  picture,
} from './forced-colors.mjs'

const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (process.env.CI) assert.ok(executablePath, 'CI must exercise the contrast themes')

// The smallest mark here, the dash of a partly checked box, is 32 pixels.
const MARK = 24
// A ring goes round the whole of its item.
const RING = 64

describe('@hozo/ui in a Windows contrast theme', { skip: !executablePath, concurrency: 2 }, () => {
  let browser
  let fixture
  before(async () => {
    fixture = await buildFixture()
    browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  })
  after(() => browser?.close())

  for (const scheme of ['light', 'dark']) {
    test(`every state shows and every word can be read: ${scheme}`, async () => {
      const page = await openFixture(browser, fixture, scheme)
      const compare = await openReader(browser)
      const cases = await page.evaluate(() => window.cases)
      assert.ok(cases.length > 40, `only ${cases.length} cases`)
      const problems = []
      const check = async (what, off, on, least) => {
        const { apart, unreadable } = await compare(off, on)
        if (apart < least) problems.push(`${what}: ${apart} pixels tell the two apart`)
        for (const text of unreadable) problems.push(`${what}: "${text}" cannot be read`)
      }

      for (const each of cases) {
        const off = await drawState(page, each, false)
        const on = await drawState(page, each, true)
        await check(each.name, off, on, MARK)
        const item = await itemOf(page, each)
        if (!item) continue
        const box = await item.boundingBox()
        const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

        // A list that is open keeps the focus on its field.
        if (!each.open) {
          await page.keyboard.press('Tab')
          const focused = await item.evaluate((node) => {
            node.focus()
            return node === document.activeElement
          })
          if (focused) await check(`${each.name}, focused`, on, await picture(page), RING)
        }

        // A hover class can outrank the class that says what is chosen.
        await check(
          `${each.name}, under the pointer`,
          await drawState(page, each, false, centre),
          await drawState(page, each, true, centre),
          MARK,
        )
      }
      assert.deepEqual(problems, [])
    })
  }
})
