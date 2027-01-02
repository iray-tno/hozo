// Buttons beside each other have one height, whatever their tone, shape and
// state, and in a pill the text is outside the round end's circle. A border
// made `neutral` 2px taller than the rest.

import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'
import { buildFixture, openFixture } from './forced-colors.mjs'

describe('@hozo/ui: the boxes of Button', () => {
  let browser
  let buttons

  before(async () => {
    const fixture = await buildFixture('scripts/button-heights-fixture.tsx')
    browser = await chromium.launch({ channel: 'chrome' })
    const page = await openFixture(browser, fixture, 'light', 'none')
    buttons = await page.$$eval('button', (nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect()
        const words = [...node.childNodes].find((child) => child.nodeType === 3)
        const range = document.createRange()
        if (words) range.selectNodeContents(words)
        const text = range.getBoundingClientRect()
        const icon = node.querySelector('svg')
        const first = words && node.firstChild !== words
        return {
          size: node.closest('[data-size]').dataset.size,
          height: box.height,
          pill: Boolean(icon && node.closest('[data-shape=pill]')),
          text: first ? text.left - box.left : box.right - text.right,
          look: node.className,
        }
      }),
    )
  })
  after(() => browser?.close())

  test('have one height for each size', () => {
    assert.equal(buttons.length, 2 * 4 * 13)
    const wrong = buttons.filter(({ size, height }) => height !== (size === 'md' ? 44 : 36))
    assert.deepEqual(wrong, [])
  })

  test('keep the text of a pill out of the circle its icon is in', () => {
    const pills = buttons.filter(({ pill }) => pill)
    assert.equal(pills.length, 2 * 4 * 2 * 2)
    assert.deepEqual(
      pills.filter(({ text, height }) => Math.abs(text - height) > 0.5),
      [],
    )
  })
})
