import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkRtlLayout } from './check-rtl-layout.mjs'

const box = (left, right) => ({ x: left, width: 200 - left - right })
const receipt = (rtl, boxes, swap = true) =>
  `[hozo-rtl-layout] ${JSON.stringify({ rtl, swap, boxes })}\n`
const ltr = {
  physical: box(13, 0),
  logical: box(13, 0),
  authored: box(26, 99),
  nativePhysical: box(13, 0),
}
const rtl = {
  physical: box(13, 0),
  logical: box(0, 13),
  authored: box(99, 26),
  nativePhysical: box(0, 13),
}

test('accepts both directions with pixel-grid rounding', () => {
  assert.equal(checkRtlLayout(receipt(false, ltr), 'ltr').measured.authored.right, 99)
  assert.equal(checkRtlLayout(receipt(true, rtl), 'rtl').measured.authored.left, 99)
})

test('rejects false-green RTL mode, an untouched Native control, or the original regressions', () => {
  assert.throws(() => checkRtlLayout(receipt(false, ltr), 'rtl'), /direction/)
  assert.throws(() => checkRtlLayout(receipt(true, rtl, false), 'rtl'), /swap/)
  for (const [sample, wrong] of [
    ['nativePhysical', box(13, 0)],
    ['physical', box(0, 13)],
    ['authored', box(26, 26)],
    ['logical', undefined],
  ]) {
    assert.throws(() => checkRtlLayout(receipt(true, { ...rtl, [sample]: wrong }), 'rtl'), {
      message: new RegExp(sample),
    })
  }
})
