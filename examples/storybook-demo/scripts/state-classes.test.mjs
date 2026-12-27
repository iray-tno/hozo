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

  // `disabled:` compiles to an attribute that a pattern has to write itself
  // beside `disabled`. Without it the class is in the sheet and never applies.
  test('apply to a button that cannot be pressed', async () => {
    const problems = []
    for (const which of await page.evaluate(() => window.stopped)) {
      await page.evaluate((which) => window.stop(which), which)
      if (which === 'AlertDialog') await page.getByRole('button', { name: 'Delete' }).click()
      const cursors = await page
        .locator('button:disabled')
        .evaluateAll((all) => all.map((node) => getComputedStyle(node).cursor))
      if (!cursors.length || cursors.some((cursor) => cursor !== 'not-allowed'))
        problems.push(`${which}: ${cursors.join(', ') || 'no disabled button'}`)
    }
    assert.deepEqual(problems, [])
  })

  // `caller-states.test.ts` asks React Native the same (#3119).
  test("give way to a caller's classes for the same state, and to no others", async () => {
    const button = page.locator('button')
    const background = async (classes, { disabled = false, hovered = false } = {}) => {
      await page.mouse.move(0, 0)
      await page.evaluate(([classes, off]) => window.button(classes, off), [classes, disabled])
      if (hovered) await button.hover()
      return button.evaluate((node) => {
        for (const animation of node.getAnimations()) animation.finish()
        return getComputedStyle(node).backgroundColor
      })
    }
    const hovered = await background('', { hovered: true })
    const disabled = await background('', { disabled: true })
    for (const classes of await page.evaluate(() => window.buttons)) {
      const [rest, hover, off] = classes.split(' ')
      const colours = [
        await background(classes),
        await background(classes, { hovered: true }),
        await background(classes, { disabled: true }),
      ]
      assert.equal(new Set([...colours, hovered, disabled]).size, 5, `${classes}: ${colours}`)
      assert.equal(await background(rest), colours[0])
      assert.equal(await background(rest, { hovered: true }), hovered)
      assert.equal(await background(rest, { disabled: true }), disabled)
      assert.equal(await background(`${rest} ${hover}`, { disabled: true }), disabled)
      assert.equal(await background(`${rest} ${off}`, { hovered: true }), hovered)
    }
  })

  // `caller-states.test.ts` asks React Native the same (#3125).
  test("a caller's item class loses to a component's state class list and wins at rest", async () => {
    const read = async (which, base, state, selector, prop = 'color') =>
      page.evaluate(
        ([which, base, state, selector, prop]) => {
          window.itemState(which, base, state)
          const node = document.querySelector(selector)
          return node ? getComputedStyle(node)[prop] : null
        },
        [which, base, state, selector, prop],
      )
    const [amber, zinc] = await page.evaluate(() => window.itemColours)
    const pairs = [
      [amber, zinc],
      [zinc, amber],
    ]
    const specs = [
      {
        name: 'Pagination',
        plain: 'button:not([aria-current]):not(:disabled)',
        states: [':disabled', '[aria-current=page]'],
      },
      {
        name: 'CommandPalette',
        plain: '[role=option]:not([data-hozo-active])',
        states: ['[data-hozo-active]'],
      },
      {
        name: 'Stepper',
        plain: '[data-hozo-state=upcoming] > :first-child',
        states: ['[data-hozo-state=completed] > :first-child'],
        extraStates: [
          '[data-hozo-state=current] > :first-child',
          '[data-hozo-state=error] > :first-child',
        ],
      },
    ]
    for (const { name, plain, states, extraStates = [] } of specs) {
      const ownPlain = await read(name, '', undefined, plain)
      const ownStates = await Promise.all(
        [...states, ...extraStates].map((selector) => read(name, '', undefined, selector)),
      )
      for (const [base, override] of pairs) {
        const callerBase = await read(name, base, undefined, plain)
        assert.notEqual(callerBase, ownPlain, `${name}: ${base} must recolour a plain item`)
        for (const [index, selector] of [...states, ...extraStates].entries()) {
          assert.equal(
            await read(name, base, undefined, selector),
            ownStates[index],
            `${name} (${selector}): ${base} on the base list must not beat the state list`,
          )
        }
        const callerOverride = await read(name, override, undefined, plain)
        assert.notEqual(callerOverride, callerBase, `${name}: ${base} and ${override} must differ`)
        for (const selector of states) {
          assert.equal(
            await read(name, base, override, selector),
            callerOverride,
            `${name} (${selector}): ${override} on the state list must beat both ${base} and the component`,
          )
        }
      }
    }

    // Owner-contract state list (`Carousel.currentPickerItemClassName`).
    const [bgAmber, bgZinc] = await page.evaluate(() => window.carouselColours)
    const ownCurrent = await read('Carousel', '', undefined, '[aria-current]', 'backgroundColor')
    const ownPlainDot = await read(
      'Carousel',
      '',
      undefined,
      '[aria-current] ~ button',
      'backgroundColor',
    )
    for (const [base, override] of [
      [bgAmber, bgZinc],
      [bgZinc, bgAmber],
    ]) {
      const callerDot = await read(
        'Carousel',
        base,
        undefined,
        '[aria-current] ~ button',
        'backgroundColor',
      )
      assert.notEqual(callerDot, ownPlainDot)
      assert.equal(
        await read('Carousel', base, undefined, '[aria-current]', 'backgroundColor'),
        ownCurrent,
      )
      const callerCurrent = await read(
        'Carousel',
        override,
        undefined,
        '[aria-current] ~ button',
        'backgroundColor',
      )
      assert.equal(
        await read('Carousel', base, override, '[aria-current]', 'backgroundColor'),
        callerCurrent,
      )
    }
  })
})
