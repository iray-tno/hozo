// Rows that move between the lists of a SortableScope (#2723).
import assert from 'node:assert/strict'
import test from 'node:test'
import { executablePath, open } from './sortable-fixture.mjs'

const COLUMN = { width: 100, height: 200, overflow: 'auto' }
const BOX = { display: 'flex', gap: 20 }
// Columns at x = 0, 120 and 240.
const BOARD = {
  lists: { a: ['A0', 'A1', 'A2'], b: ['B0', 'B1'], c: [] },
  boxes: { a: COLUMN, b: COLUMN, c: COLUMN },
}

test('a row moves to another list by pointer and by key, and the focus goes with it', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount } = await open()
  try {
    const board = () => page.evaluate(() => window.board)
    const moves = () => page.evaluate(() => window.moves)
    const spoken = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[aria-live]')].map((node) => node.textContent).join(''),
      )
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    const layers = () => page.locator('[popover]').count()
    const still = () => page.waitForTimeout(250)
    const corner = async (item) => {
      const { x, y } = await handle(item).boundingBox()
      return [Math.round(x), Math.round(y)]
    }
    const grab = async (item) => {
      const { x, y, width, height } = await handle(item).boundingBox()
      await page.mouse.move(x + width / 2, y + height / 2)
      await page.mouse.down()
      return async (dx, dy) => {
        await page.mouse.move(x + width / 2 + dx, y + height / 2 + dy, { steps: 5 })
        await still()
      }
    }

    // Over another list: its rows make room, and the one it left closes up.
    await mount(BOX, BOARD)
    let drag = await grab('A0')
    await drag(120, 10)
    assert.deepEqual(await corner('B0'), [120, 0])
    assert.deepEqual(await corner('B1'), [120, 80], 'B1 makes room')
    assert.deepEqual(await corner('A1'), [0, 0], 'A1 closes the gap')
    // The copy is over the other column, which would clip the row itself, and
    // is what is painted there.
    const copy = await page.locator('[popover]').boundingBox()
    assert.deepEqual([copy.x, copy.y], [120, 10])
    const shown = await page.screenshot({ clip: { x: 121, y: 11, width: 58, height: 34 } })
    await page.evaluate(() => {
      document.querySelector('[popover]').style.visibility = 'hidden'
    })
    const hidden = await page.screenshot({ clip: { x: 121, y: 11, width: 58, height: 34 } })
    assert.ok(!shown.equals(hidden), 'the copy is drawn')
    await page.mouse.up()
    assert.deepEqual(await board(), { a: ['A1', 'A2'], b: ['B0', 'A0', 'B1'], c: [] })
    assert.deepEqual(await moves(), [
      { key: 'A0', from: { list: 'a', index: 0 }, to: { list: 'b', index: 1 } },
    ])
    assert.equal(await layers(), 0)
    assert.equal(await focused(), 'A0')
    await still()
    assert.deepEqual(await corner('A0'), [120, 40])

    // An empty list takes one, and a move inside a list is still its own.
    drag = await grab('B1')
    await drag(120, 60)
    await page.mouse.up()
    assert.deepEqual((await board()).c, ['B1'])
    await still()
    drag = await grab('A1')
    await drag(120, 0)
    await drag(0, 45)
    await page.mouse.up()
    assert.deepEqual(await board(), { a: ['A2', 'A1'], b: ['B0', 'A0'], c: ['B1'] })
    assert.equal((await moves()).length, 2)

    // Keys. Nothing is before the first list or after the last.
    await mount(BOX, BOARD)
    await handle('A2').focus()
    await page.keyboard.press(']')
    await page.keyboard.press('Space')
    await page.keyboard.press('[')
    await page.keyboard.press(']')
    await still()
    assert.match(await spoken(), /A2 moved from List a to List b, position 3 of 3/)
    const at = await page.locator('[popover]').boundingBox()
    assert.deepEqual([at.x, at.y], [120, 80], 'at the end, where there is no row')
    const ring = await page
      .locator('[popover] button')
      .evaluate((node) => getComputedStyle(node).outlineStyle)
    assert.notEqual(ring, 'none', 'the copy shows where the keys go')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Space')
    assert.deepEqual((await board()).b, ['A2', 'B0', 'B1'])
    assert.equal(await focused(), 'A2')
    assert.ok(await handle('A2').evaluate((node) => node.matches(':focus-visible')))
    await still()
    assert.match(await spoken(), /A2 dropped from List a in List b, position 1 of 3/)
    // Escape from another list takes it home.
    await page.keyboard.press('Space')
    await page.keyboard.press(']')
    await page.keyboard.press('Escape')
    await still()
    assert.deepEqual((await board()).b, ['A2', 'B0', 'B1'])
    assert.equal(await focused(), 'A2')
    assert.equal(await layers(), 0)
    assert.deepEqual(await corner('B0'), [120, 40])

    // A disabled list is passed over, by pointer and by key.
    await mount(BOX, { ...BOARD, props: { b: { disabled: true } } })
    await handle('A0').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press(']')
    await page.keyboard.press('Space')
    assert.deepEqual((await board()).c, ['A0'])

    // A move the app does not make sends the row home.
    await mount(BOX, { ...BOARD, refuse: true })
    drag = await grab('A0')
    await drag(120, 0)
    await page.mouse.up()
    await still()
    assert.equal((await moves()).length, 1)
    assert.deepEqual(await corner('A0'), [0, 0])
    assert.deepEqual(await corner('B0'), [120, 0])
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('a row held at the edge of another list scrolls that list', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount } = await open()
  try {
    const long = Array.from({ length: 20 }, (_, i) => `B${i}`)
    await mount(BOX, { ...BOARD, lists: { a: ['A0'], b: long } })
    const { x, y } = await handle('A0').boundingBox()
    await page.mouse.move(x + 30, y + 20)
    await page.mouse.down()
    await page.mouse.move(x + 150, y + 190, { steps: 8 })
    await page.waitForFunction(() => {
      const box = document.querySelector('#box-b')
      // Twenty rows of 40px, in a box of 200.
      return box.scrollTop >= 599
    })
    await page.mouse.up()
    const { a, b } = await page.evaluate(() => window.board)
    assert.deepEqual(a, [])
    assert.ok(b.indexOf('A0') >= 19, `A0 is at ${b.indexOf('A0')} of 20`)
    assert.equal(await page.evaluate(() => document.querySelector('#box-a').scrollTop), 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('a preview follows the pointer while the row shows its place', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount, at } = await open()
  try {
    const top = async (item) => Math.round((await handle(item).boundingBox()).y)
    const middle = async () => {
      const { x, y, width, height } = await page.locator('#chip').boundingBox()
      return [Math.round(x + width / 2), Math.round(y + height / 2)]
    }
    const still = () => page.waitForTimeout(250)

    // A list on its own. The handle is at the left of a row as wide as the page.
    await mount({}, { count: 3, preview: true })
    await page.mouse.move(30, 20)
    await page.mouse.down()
    await page.mouse.move(80, 70, { steps: 5 })
    await still()
    // The pointer is 30 of 400 into the row, so 1.5 of 20 into the chip.
    assert.deepEqual(await middle(), [89, 70])
    assert.equal(await top('R0'), 40, 'the row is in the place it would land')
    assert.equal(await top('R1'), 0)
    await page.mouse.up()
    assert.equal(await at('R0'), 1)
    await still()
    assert.equal(await top('R0'), 40)
    assert.equal(await page.locator('#chip').count(), 0)

    // A key moves the row itself.
    await handle('R0').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    assert.equal(await page.locator('#chip').count(), 0)
    await page.keyboard.press('Space')
    assert.equal(await at('R0'), 2)

    // Over another list the row is not shown in its own.
    await mount(BOX, { ...BOARD, preview: true })
    await page.mouse.move(30, 20)
    await page.mouse.down()
    await page.mouse.move(150, 30, { steps: 5 })
    await still()
    const shown = () =>
      handle('A0').evaluate((node) => getComputedStyle(node.closest('li')).opacity)
    assert.equal(await shown(), '0')
    assert.equal(await top('B1'), 80)
    await page.mouse.move(30, 65, { steps: 5 })
    await still()
    assert.equal(await shown(), '1')
    assert.equal(await top('A0'), 40)
    await page.mouse.move(150, 30, { steps: 5 })
    await page.mouse.up()
    assert.deepEqual((await page.evaluate(() => window.board)).b, ['B0', 'A0', 'B1'])
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('a row is dropped on a target by pointer and by key, which says so', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount } = await open()
  try {
    // One column at x = 0 and the target at x = 120.
    const board = { lists: { a: ['A0', 'A1', 'A2'] }, boxes: { a: COLUMN }, trash: {} }
    const list = () => page.evaluate(() => window.board.a)
    const moves = () => page.evaluate(() => window.moves)
    const target = page.getByRole('group', { name: 'Trash' })
    const still = () => page.waitForTimeout(250)
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    const spoken = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[aria-live]')].map((node) => node.textContent).join(''),
      )
    const top = async (item) => Math.round((await handle(item).boundingBox()).y)
    const hold = async (x, y) => {
      await page.mouse.move(30, 20)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 5 })
      await still()
    }

    await mount(BOX, board)
    // Beside it is still the list, though the middle of the row is over it.
    await page.mouse.move(5, 20)
    await page.mouse.down()
    await page.mouse.move(110, 30, { steps: 5 })
    await still()
    assert.equal(await target.textContent(), 'trash')
    await page.mouse.move(5, 20, { steps: 5 })
    await page.mouse.up()
    await hold(150, 80)
    assert.equal(await target.textContent(), 'trash')
    await page.mouse.move(150, 30, { steps: 5 })
    await still()
    assert.equal(await target.textContent(), 'release')
    assert.equal(await top('A1'), 0, 'the list closes up')
    await page.mouse.up()
    assert.deepEqual(await list(), ['A1', 'A2'])
    assert.deepEqual(await moves(), [{ key: 'A0', from: { list: 'a', index: 0 } }])
    assert.equal(await target.textContent(), 'trash')
    assert.equal(await focused(), 'A1')

    await mount(BOX, board)
    await handle('A2').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press(']')
    await still()
    assert.equal(await target.textContent(), 'release')
    assert.match(await spoken(), /A2 over Trash/)
    await page.keyboard.press('[')
    await page.keyboard.press(']')
    await page.keyboard.press('Space')
    await still()
    assert.deepEqual(await list(), ['A0', 'A1'])
    assert.match(await spoken(), /A2 dropped on Trash/)
    assert.equal(await focused(), 'A1')

    // Refused, and disabled.
    await mount(BOX, { ...board, refuse: true })
    await hold(150, 30)
    await page.mouse.up()
    await still()
    assert.equal((await moves()).length, 1)
    assert.equal(await top('A0'), 0)
    assert.equal(await focused(), 'A0')
    await mount(BOX, { ...board, trash: { disabled: true } })
    await hold(150, 30)
    assert.equal(await target.textContent(), 'trash')
    await page.mouse.up()
    assert.deepEqual(await moves(), [])
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
