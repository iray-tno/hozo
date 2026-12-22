import assert from 'node:assert/strict'
import test from 'node:test'
import { type SortableRect, sortableDropIndex, sortableOffsets } from './sortable-model.ts'
import {
  sortableWindowDropIndex,
  sortableWindowRange,
  sortableWindowRevealOffset,
  sortableWindowRowOffset,
  sortableWindowStep,
  sortableWindowTotalHeight,
} from './sortable-window-model.ts'

function equalColumn(count: number, rowHeight: number): SortableRect[] {
  return Array.from({ length: count }, (_, index) => ({
    x: 0,
    y: index * rowHeight,
    width: 100,
    height: rowHeight,
  }))
}

test('sortableWindowTotalHeight scales linearly and rejects non-positive inputs', () => {
  assert.equal(sortableWindowTotalHeight(1000, 40), 40000)
  assert.equal(sortableWindowTotalHeight(0, 40), 0)
  assert.equal(sortableWindowTotalHeight(10, 0), 0)
  assert.equal(sortableWindowTotalHeight(-5, 40), 0)
})

test('sortableWindowRange bounds mounted rows for a 1000-row list and keeps pinned rows mounted', () => {
  const top = sortableWindowRange(1000, 40, 0, 200, 5)
  assert.equal(top.start, 0)
  assert.equal(top.end, 10)
  assert.deepEqual(top.indices, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])

  // Scrolled to row 50 while row 0 is still lifted: row 0 stays mounted before [45, 60).
  const mid = sortableWindowRange(1000, 40, 2000, 200, 5, [0])
  assert.equal(mid.start, 45)
  assert.equal(mid.end, 60)
  assert.equal(mid.indices[0], 0)
  assert.equal(mid.indices[1], 45)
  assert.equal(mid.indices.at(-1), 59)
  assert.equal(mid.indices.length, 16)

  // Pinned row inside the window is not duplicated; out-of-bounds and duplicates are ignored.
  const dedup = sortableWindowRange(1000, 40, 2000, 200, 5, [999, 50, 0, 0, -1, 1000, 999, 1.5])
  assert.equal(dedup.indices[0], 0)
  assert.equal(dedup.indices.at(-1), 999)
  assert.equal(dedup.indices.length, 17)
  assert.equal(new Set(dedup.indices).size, dedup.indices.length)

  // Negative scroll (overscroll bounce) and empty lists stay safe.
  assert.deepEqual(sortableWindowRange(1000, 40, -120, 200, 2).indices, [0, 1, 2, 3, 4, 5, 6])
  assert.deepEqual(sortableWindowRange(0, 40, 0, 200, 5), { start: 0, end: 0, indices: [] })
  assert.deepEqual(sortableWindowRange(100, 0, 0, 200, 5), { start: 0, end: 0, indices: [] })
})

test('sortableWindowDropIndex matches sortableDropIndex for equal-height vertical lists', () => {
  const count = 12
  const rowHeight = 40
  const rects = equalColumn(count, rowHeight)
  for (const from of [0, 1, 5, 11]) {
    for (const deltaY of [-500, -121, -120, -119, -41, -40, -39, -1, 0, 1, 39, 40, 41, 120, 500]) {
      assert.equal(
        sortableWindowDropIndex(count, rowHeight, from, deltaY),
        sortableDropIndex(rects, from, { x: 0, y: deltaY }, 'vertical'),
        `mismatch for from=${from}, deltaY=${deltaY}`,
      )
    }
  }
  // 1000-row drag near the bottom clamps cleanly without building rects.
  assert.equal(sortableWindowDropIndex(1000, 40, 0, 50000), 999)
  assert.equal(sortableWindowDropIndex(1000, 40, 999, -50000), 0)
  assert.equal(sortableWindowDropIndex(1000, 40, 0, 1e-30), 0)
})

test('sortableWindowRowOffset matches sortableOffsets for equal-height vertical lists', () => {
  const count = 8
  const rowHeight = 40
  const rects = equalColumn(count, rowHeight)
  for (const from of [0, 3, 7]) {
    for (const to of [0, 2, 3, 6, 7]) {
      const expected = sortableOffsets(rects, from, to, 'vertical').map((point) => point.y)
      const actual = Array.from({ length: count }, (_, index) =>
        sortableWindowRowOffset(index, from, to, rowHeight),
      )
      assert.deepEqual(actual, expected, `mismatch for from=${from}, to=${to}`)
    }
  }
  assert.equal(sortableWindowRowOffset(500, 0, 750, 40), -40)
  assert.equal(sortableWindowRowOffset(0, 0, 750, 40), 30000)
})

test('sortableWindowStep stays within list bounds', () => {
  assert.equal(sortableWindowStep(0, 'previous', 1000), 0)
  assert.equal(sortableWindowStep(0, 'next', 1000), 1)
  assert.equal(sortableWindowStep(999, 'next', 1000), 999)
  assert.equal(sortableWindowStep(999, 'previous', 1000), 998)
  assert.equal(sortableWindowStep(0, 'next', 0), 0)
})

test('sortableWindowRevealOffset scrolls minimally to show a target row', () => {
  // Already visible in [0, 200).
  assert.equal(sortableWindowRevealOffset(0, 200, 0, 40, 1000), 0)
  assert.equal(sortableWindowRevealOffset(0, 200, 4, 40, 1000), 0)
  // Row 5 spans [200, 240): scroll to 40.
  assert.equal(sortableWindowRevealOffset(0, 200, 5, 40, 1000), 40)
  // Row 30 spans [1200, 1240): scroll to 1040.
  assert.equal(sortableWindowRevealOffset(0, 200, 30, 40, 1000), 1040)
  // Scrolling back up to row 25 ([1000, 1040)) from 1040 lands at 1000.
  assert.equal(sortableWindowRevealOffset(1040, 200, 25, 40, 1000), 1000)
  // Last row in 1000-row list clamps to max scroll (39800).
  assert.equal(sortableWindowRevealOffset(0, 200, 999, 40, 1000), 39800)
  // Row taller than viewport aligns to its start.
  assert.equal(sortableWindowRevealOffset(0, 30, 5, 40, 1000), 200)
})
