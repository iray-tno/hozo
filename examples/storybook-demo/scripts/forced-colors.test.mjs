import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'
import {
  buildFixture,
  disabledOf,
  drawState,
  itemOf,
  openFixture,
  openReader,
  picture,
  readWords,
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
// WCAG 1.4.3 leaves out what is disabled. It is to be readable all the same.
const READABLE = 4.5
const READABLE_DISABLED = 3
// The theme's own text and its text for something disabled are 49 of 255 apart
// in light, which is what a pixel inside a letter shows and not one at its edge.
const PALE = 24

describe('@hozo/ui: what a state looks like', { skip: !executablePath, concurrency: 2 }, () => {
  let browser
  let fixture
  before(async () => {
    fixture = await buildFixture()
    browser = await chromium.launch({
      executablePath,
      // Chrome on Linux redraws only the part of a tile that changed, and the
      // edge of a round corner then comes out 1 of 255 off. A picture is to
      // depend on the page and not on the pictures before it.
      args: ['--no-sandbox', '--disable-partial-raster'],
    })
  })
  after(() => browser?.close())

  for (const scheme of ['light', 'dark']) {
    test(`every state shows and every word can be read in a Windows contrast theme: ${scheme}`, async () => {
      const page = await openFixture(browser, fixture, scheme)
      const compare = await openReader(browser)
      const cases = await page.evaluate(() => window.cases)
      assert.ok(cases.length > 40, `only ${cases.length} cases`)
      const problems = []
      const check = async (what, off, on, ring) => {
        const { apart, clear, unreadable } = await compare(off, on)
        if (apart < MARK) problems.push(`${what}: ${apart} pixels tell the two apart`)
        if (ring && clear < RING) problems.push(`${what}: ${clear} pixels of a ring stand out`)
        for (const text of unreadable) problems.push(`${what}: "${text}" cannot be read`)
      }

      for (const each of cases) {
        const off = await drawState(page, each, false)
        const on = await drawState(page, each, true)
        await check(each.name, off, on)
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
          if (focused) await check(`${each.name}, focused`, on, await picture(page), true)
        }

        // A hover class can outrank the class that says what is chosen.
        await check(
          `${each.name}, under the pointer`,
          await drawState(page, each, false, centre),
          await drawState(page, each, true, centre),
        )
      }
      assert.deepEqual(problems, [])
    })

    // Two states at once are where the theme's own colours went wrong: words
    // had the colour of one state and lay on the fill of the other.
    test(`every word can be read, and what is disabled looks it, in the theme's own colours: ${scheme}`, async () => {
      const page = await openFixture(browser, fixture, scheme, 'none')
      const compare = await openReader(browser)
      const problems = new Set()
      const read = async (what) => {
        for (const { text, contrast, disabled } of await readWords(page))
          if (contrast < (disabled ? READABLE_DISABLED : READABLE))
            problems.add(`${what}: "${text}" has a contrast of ${contrast.toFixed(2)}`)
      }

      for (const each of await page.evaluate(() => window.cases)) {
        const off = await drawState(page, each, false)
        await read(each.name)
        const on = await drawState(page, each, true)
        await read(each.name)
        if (!each.name.endsWith(': disabled')) continue
        const shown = (await compare(off, on, PALE)).apart
        if (shown < MARK) problems.add(`${each.name}: ${shown} pixels tell the two apart`)

        const { x, y, width, height } = await (await disabledOf(page, each)).boundingBox()
        const under = await drawState(page, each, true, { x: x + width / 2, y: y + height / 2 })
        await read(`${each.name}, under the pointer`)
        const changed = (await compare(on, under, 1)).apart
        if (changed) problems.add(`${each.name}: ${changed} pixels answer the pointer`)
      }
      assert.deepEqual([...problems], [])
    })
  }
})
