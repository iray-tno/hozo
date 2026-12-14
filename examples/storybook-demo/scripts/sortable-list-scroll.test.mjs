// A list longer than what it scrolls in: dragging a row near an edge has to
// bring the rest of the list to it (#2726).
import assert from 'node:assert/strict'
import test from 'node:test'
import { executablePath, open } from './sortable-fixture.mjs'

const BOX = { height: 200, overflowY: 'auto' }

test('a drag near an edge scrolls the list to its end and no further', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount, scrolled, at } = await open()
  try {
    const grab = async (item) => {
      const box = await handle(item).boundingBox()
      await page.mouse.move(30, box.y + 20)
      await page.mouse.down()
    }
    const middle = async (item) => (await handle(item).boundingBox()).y + 20
    /** Wait until nothing has scrolled for a while; a runaway never settles. */
    const settled = async () => {
      let last = await scrolled()
      for (let tries = 0; tries < 60; tries++) {
        await page.waitForTimeout(150)
        const now = await scrolled()
        if (now.box === last.box && now.page === last.page) return now
        last = now
      }
      assert.fail(`still scrolling: ${JSON.stringify(last)}`)
    }

    // Down: held at the box's edge, the first row reaches the last place.
    await mount(BOX)
    await grab('R0')
    await page.mouse.move(30, 195, { steps: 5 })
    assert.deepEqual(await settled(), { box: 600, page: 0 }, 'the box scrolls to the list’s end')
    assert.ok(Math.abs((await middle('R0')) - 195) < 1, 'the row stays under the pointer')
    await page.mouse.up()
    assert.equal(await at('R0'), 19)

    // Up again, with the pointer past the edge rather than inside it.
    await page.waitForTimeout(200)
    await grab('R0')
    await page.mouse.move(30, 100, { steps: 3 })
    await page.mouse.move(30, 2, { steps: 3 })
    assert.deepEqual(await settled(), { box: 0, page: 0 })
    await page.mouse.up()
    assert.equal(await at('R0'), 0)

    // Picking a row up beside an edge scrolls nothing until it is dragged
    // towards that edge.
    await mount(BOX)
    await grab('R4')
    await page.waitForTimeout(200)
    await page.mouse.move(30, 176, { steps: 2 })
    await page.waitForTimeout(200)
    assert.equal((await scrolled()).box, 0)
    await page.mouse.up()

    // The wheel, mid-drag: the row keeps to the pointer, and lands there.
    await mount(BOX)
    await grab('R0')
    await page.mouse.move(30, 110, { steps: 3 })
    await page.mouse.wheel(0, 200)
    assert.equal((await settled()).box, 200)
    assert.ok(Math.abs((await middle('R0')) - 110) < 1)
    await page.mouse.up()
    assert.equal(await at('R0'), 7)

    // No box: the page scrolls, up to the list's end and not the page's.
    await mount({})
    await grab('R0')
    await page.mouse.move(30, 495, { steps: 5 })
    assert.deepEqual(await settled(), { box: 0, page: 300 })
    await page.mouse.up()
    assert.equal(await at('R0'), 19)

    // A list in a fixed panel does not scroll the page behind it, and neither
    // does one on a page a modal has locked.
    await mount({ position: 'fixed', top: 0 })
    await grab('R0')
    await page.mouse.move(30, 495, { steps: 5 })
    await page.waitForTimeout(300)
    assert.equal((await scrolled()).page, 0)
    await page.mouse.up()
    await mount({})
    await page.evaluate(() => {
      document.body.style.overflow = 'hidden'
    })
    await grab('R0')
    await page.mouse.move(30, 495, { steps: 5 })
    await page.waitForTimeout(300)
    assert.equal((await scrolled()).page, 0)
    await page.mouse.up()

    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('a row moved by key stays on screen', { skip: !executablePath }, async () => {
  const { browser, page, errors, handle, mount, at } = await open()
  try {
    /** Where the row is once it has slid, against what shows of its scroller. */
    const shown = async (item, message) => {
      await page.waitForTimeout(250)
      const row = await handle(item).boundingBox()
      const box = await page.evaluate(() => {
        const { top, bottom } = document.querySelector('#box').getBoundingClientRect()
        return { top: Math.max(top, 0), bottom: Math.min(bottom, innerHeight) }
      })
      assert.ok(
        row.y >= box.top - 0.5 && row.y + row.height <= box.bottom + 0.5,
        `${message}: ${JSON.stringify({ row, box })}`,
      )
    }
    const press = async (key, times) => {
      for (let n = 0; n < times; n++) await page.keyboard.press(key)
    }

    // In a box, in one where the list is what its rows are placed by, and
    // where the page is what scrolls.
    for (const [where, box, list] of [
      ['box', BOX],
      [
        'positioned',
        { ...BOX, marginTop: 100 },
        { style: { position: 'relative', borderTop: '20px solid' } },
      ],
      ['list', {}, { style: BOX }],
      ['page', {}],
    ]) {
      await mount(box, { list })
      await handle('R0').focus()
      await page.keyboard.press('Space')
      await press('ArrowDown', 15)
      await shown('R0', `${where}: picked up and moved down`)
      await press('ArrowUp', 13)
      await shown('R0', `${where}: and back up`)
      await press('ArrowDown', 14)
      await page.keyboard.press('Escape')
      await shown('R0', `${where}: cancelled, back where it was`)
      assert.equal(await at('R0'), 0)

      await press('Alt+ArrowDown', 15)
      await shown('R0', `${where}: moved down without picking up`)
      assert.equal(await at('R0'), 15)
      await press('Alt+ArrowUp', 13)
      await shown('R0', `${where}: and back up`)
      assert.equal(await at('R0'), 2)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
