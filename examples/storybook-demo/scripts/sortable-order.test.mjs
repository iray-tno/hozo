// A SortableList whose app changes the order itself, and one whose order
// means something (#2777).
import assert from 'node:assert/strict'
import test from 'node:test'
import { executablePath, open } from './sortable-fixture.mjs'

test('rows slide when the app changes the order itself', {
  skip: !executablePath,
}, async () => {
  const { browser, page, errors, handle, mount } = await open()
  try {
    // What each row is sliding from, by the keyframe its transition starts at.
    const reorder = (order) =>
      page.evaluate(async (next) => {
        window.reorder(next)
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        return Object.fromEntries(
          [...document.querySelectorAll('li')].flatMap((row) =>
            row
              .getAnimations()
              .map((slide) => [row.textContent, slide.effect.getKeyframes()[0].translate]),
          ),
        )
      }, order)
    const still = () => page.waitForTimeout(250)

    await mount({}, { count: 4 })
    assert.equal(await page.locator('#box ul > li').count(), 4, 'a list is unordered')
    assert.deepEqual(await reorder(['R2', 'R0', 'R1', 'R3']), {
      R2: '0px 80px',
      R0: '0px -40px',
      R1: '0px -40px',
    })
    await still()
    assert.deepEqual(await reorder(['R2', 'R0', 'R1', 'R3']), {}, 'the same order moves nothing')
    assert.deepEqual(await reorder(['R0', 'R2', 'R3']), {}, 'nor does a row that went')

    // The focus stays on a handle whose row the app moved.
    await handle('R3').focus()
    await reorder(['R3', 'R0', 'R2'])
    assert.equal(await page.evaluate(() => document.activeElement.ariaLabel), 'R3')

    await still()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.deepEqual(await reorder(['R0', 'R2', 'R3']), {}, 'nor is anything slid when not wanted')

    await mount({}, { count: 3, list: { ordered: true } })
    assert.equal(await page.locator('#box ol > li').count(), 3)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
