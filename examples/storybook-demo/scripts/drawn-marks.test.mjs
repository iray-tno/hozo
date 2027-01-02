// The marks `@hozo/ui` draws on its own buttons are in the middle of them, in
// either reading direction. As characters they were up to 1.4px low.

import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'
import { buildFixture, openFixture } from './forced-colors.mjs'

describe('@hozo/ui: the marks of its own buttons', () => {
  let browser
  let page
  let marks

  before(async () => {
    const fixture = await buildFixture('scripts/drawn-marks-fixture.tsx')
    browser = await chromium.launch({ channel: 'chrome' })
    page = await openFixture(browser, fixture, 'light', 'none')
    await page.getByRole('button', { name: 'Dismiss: Draft deleted' }).waitFor()
    marks = await page.$$eval('button', (nodes) =>
      nodes
        .filter((node) => node.querySelector('svg'))
        .map((node) => {
          const box = node.getBoundingClientRect()
          const svg = node.querySelector('svg')
          const icon = svg.getBoundingClientRect()
          return {
            name: node.getAttribute('aria-label') ?? node.textContent,
            words: node.textContent,
            hidden: Boolean(svg.closest('[aria-hidden=true]')),
            rtl: getComputedStyle(node).direction === 'rtl',
            turned: new DOMMatrix(
              getComputedStyle(svg.parentElement).rotate === '180deg' ? 'rotate(180deg)' : '',
            ).a,
            x: icon.x + icon.width / 2 - box.x - box.width / 2,
            y: icon.y + icon.height / 2 - box.y - box.height / 2,
            width: box.width,
            height: box.height,
          }
        }),
    )
  })
  after(() => browser?.close())

  test('are in the middle, and hidden from readers', () => {
    // 17 in each direction, and the toast's.
    assert.equal(marks.length, 2 * 17 + 1, marks.map(({ name }) => name).join())
    assert.deepEqual(
      marks.filter(({ x, y, words }) => Math.abs(y) > 0.1 || (words === '' && Math.abs(x) > 0.1)),
      [],
    )
    assert.deepEqual(
      marks.filter(({ hidden }) => !hidden),
      [],
    )
  })

  test('are on a button a finger can hit', () => {
    assert.deepEqual(
      marks.filter(({ width, height }) => Math.min(width, height) < 24),
      [],
    )
  })

  test('point the way the page reads', () => {
    const arrows = marks.filter(({ name }) => /^(Previous|Next)/.test(name))
    assert.equal(arrows.length, 2 * 6)
    assert.deepEqual(
      arrows.filter(({ rtl, turned }) => rtl !== (turned === -1)),
      [],
    )
  })

  test('has step buttons as tall as the field of a NumberInput', async () => {
    const heights = await page.$eval('[role=spinbutton][aria-label=Quantity]', (field) =>
      [...field.parentElement.children].map((node) => node.getBoundingClientRect().height),
    )
    assert.equal(new Set(heights).size, 1, heights.join())
  })
})
