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
if (process.env.CI) assert.ok(executablePath, 'CI must read the classes of a state in Chrome')

// What a state is shown by. Sizes are left out: they follow from the rest.
const LOOK = [
  'color',
  'background-color',
  'border-top-color',
  'border-top-width',
  'outline-color',
  'outline-style',
  'outline-width',
  'cursor',
  'font-weight',
  'opacity',
  'box-shadow',
]

/** What an item looks like, what the state's own classes say of it, and what of that is not so. */
const readState = (item, plain) =>
  item.evaluate(
    (node, [plain, look]) => {
      const read = (classes) => {
        node.className = classes.join(' ')
        const style = getComputedStyle(node)
        return look.map((property) => style.getPropertyValue(property))
      }
      const all = [...node.classList]
      const others = document.querySelector(plain).classList
      const nothing = read([])
      const alone = read(all.filter((one) => !others.contains(one)))
      const both = read(all)
      const said = look.map((_, at) => at).filter((at) => alone[at] !== nothing[at])
      return {
        look: Object.fromEntries(look.map((property, at) => [property, both[at]])),
        said: said.map((at) => look[at]),
        lost: said
          .filter((at) => alone[at] !== both[at])
          .map((at) => `${look[at]} is ${both[at]}, not ${alone[at]}`),
      }
    },
    [plain, LOOK],
  )

const dragFile = (node) =>
  node.dispatchEvent(
    new DragEvent('dragenter', { bubbles: true, dataTransfer: new DataTransfer() }),
  )

// A pattern adds a state's classes to those every item has. React Native lets
// the later list win. On the Web the later rule in the sheet does, so a list
// that reads well can leave the state looking like any other item there.
describe('@hozo/ui: the classes for a state on the Web', { skip: !executablePath }, () => {
  let browser
  let page
  before(async () => {
    const fixture = await buildFixture('scripts/state-classes-fixture.tsx')
    browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
    page = await openFixture(browser, fixture, 'light', 'none')
  })
  after(() => browser?.close())

  test('win over the classes every item has, also under the pointer', async () => {
    const problems = []
    for (const { name, item, plain, keys, file, inert } of await page.evaluate(
      () => window.cases,
    )) {
      const looks = []
      for (const pointer of [false, true]) {
        await page.mouse.move(0, 0)
        await page.evaluate((name) => window.show(name), name)
        if (keys) {
          await page.locator('input, [role=combobox]').first().focus()
          for (const key of keys) await page.keyboard.press(key)
        }
        const it = page.locator(item).first()
        if (file) await it.evaluate(dragFile)
        if (pointer) await it.hover({ force: true })
        const { look, said, lost } = await readState(it, plain)
        const where = `${name}${pointer ? ', under the pointer' : ''}`
        assert.ok(said.length > 0, `${where}: the state has no classes of its own`)
        problems.push(...lost.map((what) => `${where}: ${what}`))
        looks.push(look)
      }
      if (!inert) continue
      for (const [property, value] of Object.entries(looks[1]))
        if (value !== looks[0][property])
          problems.push(
            `${name}, under the pointer: ${property} is ${value}, as if it could be pressed`,
          )
    }
    assert.deepEqual(problems, [])
  })

  // It takes a black and a white one from the colour under it (#3090).
  test("give way to a caller's colours on the thumb of the colour picker", async () => {
    const [own, ...callers] = await page.evaluate(() =>
      window.thumbs.map((classes) => {
        window.thumb(classes)
        const { borderTopColor, outlineColor } = getComputedStyle(
          document.querySelector('[role=slider]'),
        )
        return [borderTopColor, outlineColor]
      }),
    )
    assert.deepEqual(own, ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'])
    for (const [border, outline] of callers) {
      assert.equal(border, outline)
      assert.ok(!own.includes(border), border)
    }
    assert.notDeepEqual(callers[0], callers[1])
  })
})
