// Windowed SortableList in a real browser (#2727): 1,000 rows, bounded DOM,
// pointer auto-scroll past the initial window, keyboard reorder across rows
// that scroll out of view without losing focus, and axe-core checks.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { executablePath, open } from './sortable-fixture.mjs'

const require = createRequire(import.meta.url)
const axePath = require.resolve('axe-core/axe.min.js')

const BOX = { height: 200, overflowY: 'auto' }
const COUNT = 1000

test('windowed SortableList bounds DOM, validates with axe-core, and auto-scrolls a 1000-row drag', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount, scrolled, at } = await open()
  try {
    await mount(BOX, {
      count: COUNT,
      list: { accessibilityLabel: 'Tasks', rowHeight: 40, overscan: 5 },
    })

    // Only the visible slice plus overscan is mounted, not all 1,000 rows.
    const initial = await page.evaluate(() => {
      const items = [...document.querySelectorAll('li')]
      return {
        count: items.length,
        setSize: items.map((node) => node.getAttribute('aria-setsize')),
        posInSet: items.map((node) => Number(node.getAttribute('aria-posinset'))),
      }
    })
    assert.ok(initial.count > 0 && initial.count < 30, `expected bounded DOM, got ${initial.count}`)
    assert.ok(initial.setSize.every((value) => value === String(COUNT)))
    assert.deepEqual(
      initial.posInSet,
      Array.from({ length: initial.count }, (_, index) => index + 1),
    )

    // axe-core clean at rest and while a row is lifted.
    await page.addScriptTag({ path: axePath })
    const restAudit = await page.evaluate(() => window.axe.run(document.querySelector('#box')))
    assert.deepEqual(
      restAudit.violations.map((v) => v.id),
      [],
      JSON.stringify(restAudit.violations, null, 2),
    )

    // Drag R0 near the bottom edge until the list auto-scrolls well past the initial window.
    const startBox = await handle('R0').boundingBox()
    await page.mouse.move(30, startBox.y + 20)
    await page.mouse.down()
    await page.mouse.move(30, 195, { steps: 5 })
    await page.waitForFunction(() => document.querySelector('#box').scrollTop >= 900, null, {
      timeout: 5000,
    })

    // Mid-drag: R0 stayed mounted (pinned) under the pointer and DOM count stayed bounded.
    const midDrag = await page.evaluate(() => ({
      mounted: document.querySelectorAll('li').length,
      scrollTop: document.querySelector('#box').scrollTop,
    }))
    assert.ok(midDrag.mounted < 30, `mid-drag DOM grew to ${midDrag.mounted}`)
    const draggedBox = await handle('R0').boundingBox()
    assert.ok(draggedBox, 'pinned row handle remained mounted while scrolled far away')
    assert.ok(
      Math.abs(draggedBox.y + draggedBox.height / 2 - 195) < 4,
      `row drifted from pointer: ${JSON.stringify(draggedBox)}`,
    )

    // Move away from edge so scrolling stops cleanly, then drop.
    await page.mouse.move(30, 100, { steps: 3 })
    await page.waitForTimeout(50)
    await page.mouse.up()

    const landed = await at('R0')
    assert.ok(landed >= 20, `expected R0 to land past initial window, landed at ${landed}`)
    assert.deepEqual(
      await page.evaluate(() => [
        document.activeElement?.getAttribute('aria-label'),
        document.activeElement?.matches(':focus-visible'),
      ]),
      ['R0', false],
    )

    // Wheel mid-drag on a 1,000-row list keeps the pinned row under the pointer.
    await mount(BOX, {
      count: COUNT,
      list: { accessibilityLabel: 'Tasks', rowHeight: 40, overscan: 5 },
    })
    const topBox = await handle('R0').boundingBox()
    await page.mouse.move(30, topBox.y + 20)
    await page.mouse.down()
    await page.mouse.move(30, 110, { steps: 3 })
    await page.mouse.wheel(0, 1200)
    await page.waitForFunction(() => document.querySelector('#box').scrollTop >= 1200, null, {
      timeout: 3000,
    })
    await page.waitForTimeout(100)
    assert.ok((await scrolled()).box >= 1200)
    await page.mouse.up()
    assert.ok((await at('R0')) >= 30, `expected wheel-drag drop >= 30, got ${await at('R0')}`)

    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})

test('windowed SortableList keeps keyboard focus across 1000 rows for lift/drop, cancel, Alt+Arrow and self-scrolling', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount, at } = await open()
  try {
    const press = async (key, times) => {
      for (let n = 0; n < times; n++) await page.keyboard.press(key)
    }
    const visibleIn = async (item, selector) => {
      await page.waitForTimeout(200)
      const row = await handle(item).boundingBox()
      const box = await page.evaluate((sel) => {
        const { top, bottom } = document.querySelector(sel).getBoundingClientRect()
        return { top: Math.max(top, 0), bottom: Math.min(bottom, innerHeight) }
      }, selector)
      assert.ok(row, `${item} should be mounted`)
      assert.ok(
        row.y >= box.top - 1 && row.y + row.height <= box.bottom + 1,
        `${item} not visible in ${selector}: ${JSON.stringify({ row, box })}`,
      )
    }

    await mount(BOX, {
      count: COUNT,
      list: { accessibilityLabel: 'Tasks', rowHeight: 40, overscan: 5 },
    })
    await page.addScriptTag({ path: axePath })

    // Lift R0 and step 30 rows down (far past the initial window).
    await handle('R0').focus()
    await page.keyboard.press('Space')
    await press('ArrowDown', 30)

    const liftedState = await page.evaluate(() => ({
      activeLabel: document.activeElement?.getAttribute('aria-label'),
      pressed: document.activeElement?.getAttribute('aria-pressed'),
      mounted: document.querySelectorAll('li').length,
      orderIndex: window.order.indexOf('R0'),
    }))
    assert.equal(liftedState.activeLabel, 'R0', 'pinned handle keeps focus while scrolled away')
    assert.equal(liftedState.pressed, 'true')
    assert.ok(liftedState.mounted < 30, `lifted DOM grew to ${liftedState.mounted}`)
    assert.equal(liftedState.orderIndex, 0, 'nothing commits before drop')

    // axe-core clean while lifted with a pinned row outside the window.
    const liftedAudit = await page.evaluate(() => window.axe.run(document.querySelector('#box')))
    assert.deepEqual(
      liftedAudit.violations.map((v) => v.id),
      [],
      JSON.stringify(liftedAudit.violations, null, 2),
    )

    // Drop: R0 moves to index 30 and keeps visible keyboard focus.
    await page.keyboard.press('Space')
    assert.equal(await at('R0'), 30)
    assert.deepEqual(
      await page.evaluate(() => [
        document.activeElement?.getAttribute('aria-label'),
        document.activeElement?.getAttribute('aria-pressed'),
        document.activeElement?.matches(':focus-visible'),
      ]),
      ['R0', 'false', true],
    )
    await visibleIn('R0', '#box')

    // Lift in the middle (index 30) and step UP 25 rows past the window, then drop at index 5.
    await page.keyboard.press('Enter')
    await press('ArrowUp', 25)
    await page.keyboard.press('Enter')
    assert.equal(await at('R0'), 5)
    assert.deepEqual(
      await page.evaluate(() => [
        document.activeElement?.getAttribute('aria-label'),
        document.activeElement?.matches(':focus-visible'),
      ]),
      ['R0', true],
    )
    await visibleIn('R0', '#box')

    // Escape cancel scrolls back to the origin row and keeps focus without reordering.
    await page.keyboard.press('Space')
    await press('ArrowDown', 25)
    await page.keyboard.press('Escape')
    assert.equal(await at('R0'), 5)
    assert.deepEqual(
      await page.evaluate(() => [
        document.activeElement?.getAttribute('aria-label'),
        document.activeElement?.matches(':focus-visible'),
      ]),
      ['R0', true],
    )
    await visibleIn('R0', '#box')

    // Alt+ArrowDown moves past the initial window without lifting and keeps focus.
    await press('Alt+ArrowDown', 20)
    assert.equal(await at('R0'), 25)
    assert.deepEqual(
      await page.evaluate(() => [
        document.activeElement?.getAttribute('aria-label'),
        document.activeElement?.matches(':focus-visible'),
      ]),
      ['R0', true],
    )
    await visibleIn('R0', '#box')

    // Self-scrolling list: caller passes height + overflowY directly to SortableList.
    await mount(
      {},
      {
        count: COUNT,
        list: { accessibilityLabel: 'Self scroll', rowHeight: 40, overscan: 5, style: BOX },
      },
    )
    assert.ok(
      (await page.evaluate(() => document.querySelectorAll('li').length)) < 30,
      'self-scrolling list keeps DOM bounded',
    )
    await handle('R0').focus()
    await page.keyboard.press('Space')
    await press('ArrowDown', 20)
    await page.keyboard.press('Space')
    assert.equal(await at('R0'), 20)
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
      'R0',
    )

    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
