// SortableList laid out side by side and in lines that wrap (#2722).
import assert from 'node:assert/strict'
import test from 'node:test'
import { executablePath, open } from './sortable-fixture.mjs'

// Three 100 by 40 cells to a line, 10 apart:  R0 R1 R2 / R3 R4 R5 / R6
const GRID = {
  count: 7,
  list: {
    layout: 'grid',
    style: { display: 'grid', gridTemplateColumns: 'repeat(3, 100px)', gap: 10 },
  },
}
// One line of 12, wider than the list, which is what scrolls.
const LINE = {
  count: 12,
  widths: [50, 90, 70, 50, 90, 70, 50, 90, 70, 50, 90, 70],
  list: { layout: 'horizontal', style: { display: 'flex', width: 200, overflowX: 'auto' } },
}

test('a grid and a line reorder by pointer and by key, in either direction', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount, at } = await open()
  try {
    const order = () => page.evaluate(() => window.order.map((item) => item.slice(1)).join(' '))
    const centre = async (item) => {
      const box = await handle(item).boundingBox()
      return [box.x + box.width / 2, box.y + box.height / 2]
    }
    const still = () => page.waitForTimeout(250)
    const grab = async (item) => {
      const [x, y] = await centre(item)
      await page.mouse.move(x, y)
      await page.mouse.down()
      return [x, y]
    }
    const near = (actual, expected, message) =>
      assert.ok(
        actual.every((value, index) => Math.abs(value - expected[index]) < 1),
        `${message}: ${actual} is not ${expected}`,
      )

    await mount({}, GRID)
    const slots = Object.fromEntries(
      await Promise.all([0, 1, 2, 3, 4].map(async (n) => [n, await centre(`R${n}`)])),
    )
    const [x, y] = await grab('R0')
    await page.mouse.move(x + 100, y + 44, { steps: 5 })
    await still()
    near(await centre('R0'), [x + 100, y + 44], 'the cell follows the pointer both ways')
    near(await centre('R1'), slots[0], 'the next one closes the gap')
    near(await centre('R3'), slots[2], 'and one from the line below comes up')
    near(await centre('R4'), slots[3], 'up to where the cell will land')
    await page.mouse.up()
    assert.equal(await order(), '1 2 3 4 0 5 6')
    await still()
    near(await centre('R0'), slots[4], 'it settles in the slot')

    // Keys, picked up: down a line, along it, and past its end.
    await mount({}, GRID)
    await handle('R1').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    assert.equal(await order(), '0 2 3 4 5 6 1')
    // And without picking up: the only cell of the last line goes up.
    await page.keyboard.press('Alt+ArrowUp')
    assert.equal(await order(), '0 2 3 1 4 5 6')

    // Right to left, the next cell is to the left, for both.
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    await mount({}, GRID)
    await handle('R0').focus()
    await page.keyboard.press('Alt+ArrowLeft')
    assert.equal(await order(), '1 0 2 3 4 5 6')
    await still()
    const [rx, ry] = await grab('R1')
    await page.mouse.move(rx - 220, ry, { steps: 5 })
    await page.mouse.up()
    assert.equal(await order(), '0 2 1 3 4 5 6')

    for (const dir of ['ltr', 'rtl']) {
      const sign = dir === 'rtl' ? -1 : 1
      await page.evaluate((value) => {
        document.documentElement.dir = value
      }, dir)
      await mount({}, LINE)
      const [lx, ly] = await grab('R0')
      // Straying down moves nothing down.
      await page.mouse.move(lx + sign * 90, ly + 30, { steps: 5 })
      await still()
      near(await centre('R0'), [lx + sign * 90, ly], `${dir}: a line moves one way`)
      // To the edge and held there: it scrolls to the end and stops.
      await page.mouse.move(lx + sign * 170, ly, { steps: 5 })
      const scrolled = () => page.evaluate(() => document.querySelector('ul').scrollLeft)
      let last
      let now = await scrolled()
      for (let tries = 0; tries < 40 && now !== last; tries++) {
        await page.waitForTimeout(200)
        last = now
        now = await scrolled()
      }
      assert.equal(now, sign * (840 - 200), `${dir}: scrolls to where the rows end`)
      await page.mouse.up()
      assert.equal(await at('R0'), 11, dir)

      // And back by key, which keeps it in sight.
      const back = dir === 'rtl' ? 'Alt+ArrowRight' : 'Alt+ArrowLeft'
      for (let n = 0; n < 11; n++) await page.keyboard.press(back)
      await still()
      assert.equal(await at('R0'), 0, dir)
      assert.ok(Math.abs(await scrolled()) < 1, `${dir}: scrolled back with it`)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
