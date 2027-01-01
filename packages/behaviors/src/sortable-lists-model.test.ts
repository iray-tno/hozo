import assert from 'node:assert/strict'
import test from 'node:test'
import { hozoMessages } from './messages/all.ts'
import {
  sortableInsertIndex,
  sortableInsertion,
  sortableListAction,
  sortableListActionTarget,
  sortableListAnnouncement,
  sortableNearestList,
  sortableTargetAnnouncement,
} from './sortable-lists-model.ts'
import { type SortableRect, sortableKeyAction } from './sortable-model.ts'

/** A column of rows with the given heights, `gap` apart, starting at `top`. */
function column(heights: number[], gap = 0, top = 0): SortableRect[] {
  let y = top
  return heights.map((height) => {
    const rect = { x: 0, y, width: 100, height }
    y += height + gap
    return rect
  })
}

/** Cells of 100 by 50 with 10 between them, `across` to a line. */
function grid(count: number, across: number, rtl = false): SortableRect[] {
  return Array.from({ length: count }, (_, index) => {
    const column = index % across
    return {
      x: (rtl ? across - 1 - column : column) * 110,
      y: Math.floor(index / across) * 60,
      width: 100,
      height: 50,
    }
  })
}

const incoming = { width: 100, height: 30, gap: 6, start: { x: 12, y: 8 } }

test('a list makes room for a row of another size, at either end or between', () => {
  const rects = column([40, 40], 10, 8)
  // Centres at 28 and 78.
  const at = (y: number) => sortableInsertIndex(rects, { x: 0, y }, incoming)
  assert.deepEqual([at(-100), at(27), at(29), at(79)], [0, 0, 1, 2])
  assert.deepEqual(sortableInsertion(rects, 1, incoming), {
    offsets: [
      { x: 0, y: 0 },
      { x: 0, y: 40 },
    ],
    place: { x: 0, y: 58 },
  })
  assert.deepEqual(sortableInsertion(rects, 2, incoming).place, { x: 0, y: 108 })
  // One row shows no gap, so the one the row came with is used.
  assert.deepEqual(sortableInsertion(column([40]), 0, incoming).offsets, [{ x: 0, y: 36 }])
})

test('an empty list takes a row past its padding, in every layout', () => {
  for (const layout of ['vertical', 'horizontal', 'grid'] as const) {
    assert.equal(sortableInsertIndex([], { x: 500, y: 500 }, incoming, layout), 0)
    assert.deepEqual(sortableInsertion([], 0, incoming, layout), {
      offsets: [],
      place: { x: 12, y: 8 },
    })
  }
})

test('a horizontal list makes room in either writing direction', () => {
  const rects: SortableRect[] = [0, 60].map((x) => ({ x, y: 0, width: 50, height: 30 }))
  const rtl = rects.map((rect) => ({ ...rect, x: -rect.x - rect.width }))
  assert.equal(sortableInsertIndex(rects, { x: 30, y: 0 }, incoming, 'horizontal'), 1)
  assert.equal(sortableInsertIndex(rtl, { x: -30, y: 0 }, incoming, 'horizontal'), 1)
  assert.deepEqual(sortableInsertion(rects, 1, incoming, 'horizontal'), {
    offsets: [
      { x: 0, y: 0 },
      { x: 110, y: 0 },
    ],
    place: { x: 60, y: 0 },
  })
  assert.deepEqual(sortableInsertion(rtl, 1, incoming, 'horizontal'), {
    offsets: [
      { x: 0, y: 0 },
      { x: -110, y: 0 },
    ],
    place: { x: -160, y: 0 },
  })
})

test('a grid makes room by one slot each, and starts a line when the last is full', () => {
  const cell = { ...incoming, height: 50, gap: 10 }
  // 0 1 2 / 3 _
  const short = sortableInsertion(grid(4, 3), 2, cell, 'grid')
  assert.deepEqual(short.offsets, [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: -220, y: 60 },
    { x: 110, y: 0 },
  ])
  assert.deepEqual(short.place, { x: 220, y: 0 })
  // Two full lines: the next slot is under the first cell.
  assert.deepEqual(sortableInsertion(grid(6, 3), 6, cell, 'grid').place, { x: 0, y: 120 })
  assert.equal(sortableInsertIndex(grid(6, 3), { x: 50, y: 400 }, cell, 'grid'), 6)
  assert.equal(sortableInsertIndex(grid(6, 3), { x: 160, y: 85 }, cell, 'grid'), 4)
  assert.deepEqual(sortableInsertion(grid(1, 3), 1, cell, 'grid').place, { x: 110, y: 0 })
})

test('a drag is over the list it is in, in line with, or nearest to', () => {
  const tall = { box: { x: 0, y: 0, width: 100, height: 400 }, layout: 'vertical' as const }
  // Empty: no height to be inside of.
  const empty = { box: { x: 120, y: 0, width: 100, height: 0 }, layout: 'vertical' as const }
  const columns = [tall, empty]
  assert.equal(sortableNearestList(columns, { x: 50, y: 50 }), 0)
  assert.equal(sortableNearestList(columns, { x: 108, y: 10 }), 0)
  assert.equal(sortableNearestList(columns, { x: 119, y: 5 }), 1)
  // Far down the empty column, where the tall one is nearer.
  assert.equal(sortableNearestList(columns, { x: 125, y: 300 }), 1)
  // One above the other, and lines, which are in line with what is beside them.
  const below = { box: { x: 0, y: 500, width: 100, height: 100 }, layout: 'vertical' as const }
  assert.equal(sortableNearestList([tall, below], { x: 50, y: 470 }), 1)
  const line = (y: number, width: number) => ({
    box: { x: 0, y, width, height: 40 },
    layout: 'horizontal' as const,
  })
  assert.equal(sortableNearestList([line(0, 400), line(50, 0)], { x: 300, y: 60 }), 1)
  assert.equal(sortableNearestList([], { x: 0, y: 0 }), -1)
})

test('another list is reached by key, by action and in words', () => {
  assert.deepEqual(sortableKeyAction({ key: ']' }, true), { action: 'nextList', consume: true })
  assert.deepEqual(sortableKeyAction({ key: '[' }, true, 'grid', true), {
    action: 'previousList',
    consume: true,
  })
  assert.equal(sortableKeyAction({ key: ']' }, false), undefined)
  const action = sortableListAction('done')
  assert.ok(hozoMessages[action.label])
  assert.equal(sortableListActionTarget(action.name), 'done')
  assert.equal(sortableListActionTarget('moveUp'), undefined)
  for (const event of ['moved', 'dropped'] as const) {
    const { key, params } = sortableListAnnouncement(event, 'Card', { from: 'A', to: 'B' }, 0, 3)
    assert.ok(hozoMessages[key])
    assert.deepEqual(params, { label: 'Card', from: 'A', to: 'B', position: 1, count: 3 })
  }
})

test('a target is dropped on only from inside it', () => {
  const layout = 'vertical' as const
  const list = { box: { x: 0, y: 0, width: 100, height: 400 }, layout }
  const target = { box: { x: 40, y: 40, width: 20, height: 20 }, layout, target: true }
  assert.equal(sortableNearestList([list, target], { x: 50, y: 50 }), 1)
  assert.equal(sortableNearestList([list, target], { x: 50, y: 70 }), 0)
  assert.equal(sortableNearestList([target], { x: 50, y: 70 }), -1)
  assert.ok(hozoMessages[sortableListAction('trash', true).label])
  for (const event of ['moved', 'dropped'] as const) {
    const { key, params } = sortableTargetAnnouncement(event, 'Card', 'Trash')
    assert.ok(hozoMessages[key])
    assert.deepEqual(params, { label: 'Card', target: 'Trash' })
  }
})
