import assert from 'node:assert/strict'
import test from 'node:test'
import { hozoMessages } from './messages/all.ts'
import {
  moveItem,
  type SortableRect,
  sortableActions,
  sortableActionTarget,
  sortableAnnouncement,
  sortableDropIndex,
  sortableKeyAction,
  sortableOffsets,
  sortableReorder,
  sortableScrollSpeed,
  sortableStep,
} from './sortable-model.ts'

/** A column of rows with the given heights, `gap` apart, starting at `top`. */
function column(heights: number[], gap = 0, top = 0): SortableRect[] {
  let y = top
  return heights.map((height) => {
    const rect = { x: 0, y, width: 100, height }
    y += height + gap
    return rect
  })
}

const tops = (offsets: { x: number; y: number }[]) => {
  for (const { x } of offsets) assert.equal(x, 0)
  return offsets.map(({ y }) => y)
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

test('moveItem moves one element and leaves the input alone', () => {
  const items = ['a', 'b', 'c', 'd']
  assert.deepEqual(moveItem(items, 0, 2), ['b', 'c', 'a', 'd'])
  assert.deepEqual(moveItem(items, 3, 0), ['d', 'a', 'b', 'c'])
  assert.deepEqual(moveItem(items, 1, 1), items)
  assert.deepEqual(moveItem(items, 1, 99), ['a', 'c', 'd', 'b'])
  assert.deepEqual(items, ['a', 'b', 'c', 'd'])
})

test('a lifted row lands past every row whose centre it has crossed', () => {
  const rects = column([40, 40, 40, 40])
  assert.equal(sortableDropIndex(rects, 0, { x: 0, y: 0 }), 0)
  // Centre 20 -> 59: not yet past row 1's centre (60).
  assert.equal(sortableDropIndex(rects, 0, { x: 0, y: 39 }), 0)
  assert.equal(sortableDropIndex(rects, 0, { x: 0, y: 41 }), 1)
  assert.equal(sortableDropIndex(rects, 0, { x: 0, y: 500 }), 3)
  assert.equal(sortableDropIndex(rects, 3, { x: 0, y: -41 }), 2)
  assert.equal(sortableDropIndex(rects, 3, { x: 0, y: -500 }), 0)
})

test('the drop position reads centres, so rows of different heights are crossed at their middle', () => {
  const rects = column([20, 100, 20])
  // Row 0's centre is 10; row 1's is 70.
  assert.equal(sortableDropIndex(rects, 0, { x: 0, y: 59 }), 0)
  assert.equal(sortableDropIndex(rects, 0, { x: 0, y: 61 }), 1)
})

test('the other rows slide by the lifted row’s size and keep the gaps between slots', () => {
  const rects = column([40, 40, 40, 40], 8)
  // Row 0 to slot 2: rows 1 and 2 move up one slot (48), row 0 down two.
  assert.deepEqual(tops(sortableOffsets(rects, 0, 2)), [96, -48, -48, 0])
  assert.deepEqual(tops(sortableOffsets(rects, 3, 1)), [0, 48, 48, -96])
  assert.deepEqual(tops(sortableOffsets(rects, 2, 2)), [0, 0, 0, 0])
})

test('with rows of different heights each lands where the new order would lay it out', () => {
  const rects = column([20, 60, 30], 4, 100)
  // New order: 1, 2, 0 -> tops 100, 164, 198.
  assert.deepEqual(tops(sortableOffsets(rects, 0, 2)), [98, -24, -24])
})

test('a horizontal list reads x and width, in either writing direction', () => {
  const widths = [50, 80, 30]
  let x = 0
  const rects: SortableRect[] = widths.map((width) => {
    const rect = { x, y: 0, width, height: 10 }
    x += width + 4
    return rect
  })
  assert.equal(sortableDropIndex(rects, 0, { x: 60, y: 99 }, 'horizontal'), 0)
  assert.equal(sortableDropIndex(rects, 0, { x: 70, y: 0 }, 'horizontal'), 1)
  const offsets = sortableOffsets(rects, 0, 1, 'horizontal')
  assert.deepEqual(offsets, [
    { x: 84, y: 0 },
    { x: -54, y: 0 },
    { x: 0, y: 0 },
  ])
  const rtl = rects.map((rect) => ({ ...rect, x: -rect.x - rect.width }))
  assert.equal(sortableDropIndex(rtl, 0, { x: -60, y: 0 }, 'horizontal'), 0)
  assert.equal(sortableDropIndex(rtl, 0, { x: -70, y: 0 }, 'horizontal'), 1)
  assert.deepEqual(
    sortableOffsets(rtl, 0, 1, 'horizontal'),
    offsets.map((offset) => ({ x: offset.x === 0 ? 0 : -offset.x, y: 0 })),
  )
})

test('in a grid a lifted cell lands in the slot it is nearest', () => {
  // 0 1 2
  // 3 4
  const rects = grid(5, 3)
  const at = (from: number, x: number, y: number) =>
    sortableDropIndex(rects, from, { x, y }, 'grid')
  assert.equal(at(0, 0, 0), 0)
  assert.equal(at(0, 54, 0), 0)
  assert.equal(at(0, 56, 0), 1)
  assert.equal(at(0, 100, 55), 4)
  // Below the short last line, the nearest there is.
  assert.equal(at(2, 0, 60), 2)
  assert.equal(at(2, -60, 500), 4)
  assert.equal(at(4, -500, -500), 0)
})

test('the cells a grid move passes each take the next slot, across line ends', () => {
  const rects = grid(5, 3)
  assert.deepEqual(sortableOffsets(rects, 1, 3, 'grid'), [
    { x: 0, y: 0 },
    { x: -110, y: 60 },
    { x: -110, y: 0 },
    { x: 220, y: -60 },
    { x: 0, y: 0 },
  ])
})

test('up and down in a grid keep the column, or the nearest cell of a short line', () => {
  const rects = grid(8, 3)
  assert.equal(sortableStep(1, 'down', rects), 4)
  assert.equal(sortableStep(4, 'up', rects), 1)
  assert.equal(sortableStep(5, 'down', rects), 7)
  assert.equal(sortableStep(7, 'down', rects), 7)
  assert.equal(sortableStep(0, 'up', rects), 0)
  // Left and right follow the order past the end of a line.
  assert.equal(sortableStep(2, 'next', rects), 3)
  assert.equal(sortableStep(3, 'previous', rects), 2)
  assert.equal(sortableStep(0, 'down', grid(6, 3, true)), 3)
  // A cell of another height on the same line is not the line below.
  const uneven = grid(4, 2).map((rect) => ({ ...rect, y: rect.y && 100 }))
  uneven[1] = { ...(uneven[1] as SortableRect), height: 90 }
  assert.equal(sortableStep(1, 'down', uneven), 3)
  assert.equal(sortableStep(0, 'down', uneven), 2)
  assert.equal(sortableStep(2, 'up', uneven), 0)
  // Lines that touch, with no gap.
  const tight = grid(4, 2).map((rect) => ({ ...rect, y: rect.y && 49.9 }))
  assert.equal(sortableStep(0, 'down', tight), 2)
  assert.equal(sortableStep(3, 'up', tight), 1)
})

test('arrows follow the layout and the writing direction', () => {
  const action = (key: string, ...rest: [('vertical' | 'horizontal' | 'grid')?, boolean?]) =>
    sortableKeyAction({ key }, true, ...rest)?.action
  assert.equal(action('ArrowUp', 'grid'), 'up')
  assert.equal(action('ArrowDown', 'grid', true), 'down')
  assert.equal(action('ArrowRight', 'grid'), 'next')
  assert.equal(action('ArrowRight', 'grid', true), 'previous')
  assert.equal(action('ArrowLeft', 'horizontal', true), 'next')
  assert.equal(action('ArrowLeft', 'vertical', true), undefined)
  assert.equal(sortableKeyAction({ key: 'ArrowUp' }, false, 'grid'), undefined)
})

test('a drop back home asks for nothing', () => {
  assert.equal(sortableReorder({ key: 'a', from: 2, to: 2, via: 'pointer' }), undefined)
  assert.deepEqual(sortableReorder({ key: 'a', from: 2, to: 0, via: 'keyboard' }), {
    key: 'a',
    from: 2,
    to: 0,
  })
})

test('keys on a handle: lift, move, drop, cancel, and Alt+arrow without lifting', () => {
  assert.deepEqual(sortableKeyAction({ key: ' ' }, false), { action: 'lift', consume: true })
  assert.deepEqual(sortableKeyAction({ key: 'Enter' }, true), { action: 'drop', consume: true })
  assert.deepEqual(sortableKeyAction({ key: 'ArrowDown' }, true), { action: 'next', consume: true })
  assert.deepEqual(sortableKeyAction({ key: 'ArrowUp' }, true), {
    action: 'previous',
    consume: true,
  })
  assert.deepEqual(sortableKeyAction({ key: 'Escape' }, true), { action: 'cancel', consume: true })
  // Tab drops and still moves focus.
  assert.deepEqual(sortableKeyAction({ key: 'Tab' }, true), { action: 'drop', consume: false })
  assert.deepEqual(sortableKeyAction({ key: 'ArrowDown', altKey: true }, false), {
    action: 'next',
    consume: true,
  })
  // Unlifted arrows, Escape and Tab belong to the page.
  assert.equal(sortableKeyAction({ key: 'ArrowDown' }, false), undefined)
  assert.equal(sortableKeyAction({ key: 'Escape' }, false), undefined)
  assert.equal(sortableKeyAction({ key: 'Tab' }, false), undefined)
  // A horizontal list moves with left and right.
  assert.deepEqual(sortableKeyAction({ key: 'ArrowRight' }, true, 'horizontal'), {
    action: 'next',
    consume: true,
  })
  assert.equal(sortableKeyAction({ key: 'ArrowDown' }, true, 'horizontal'), undefined)
})

test('a drag scrolls only near an edge, faster the nearer it is', () => {
  assert.equal(sortableScrollSpeed(200, 0, 400), 0)
  assert.equal(sortableScrollSpeed(48, 0, 400), 0)
  assert.equal(sortableScrollSpeed(24, 0, 400), -450)
  assert.equal(sortableScrollSpeed(376, 0, 400), 450)
  // Past the edge is as fast as at it.
  assert.equal(sortableScrollSpeed(-500, 0, 400), -900)
  assert.equal(sortableScrollSpeed(900, 0, 400), 900)
  // A short view keeps a middle that does not scroll; one with no height never scrolls.
  assert.equal(sortableScrollSpeed(40, 0, 80), 0)
  assert.equal(sortableScrollSpeed(10, 0, 0), 0)
})

test('a step stays inside the list', () => {
  assert.equal(sortableStep(0, 'previous', column([10, 10, 10])), 0)
  assert.equal(sortableStep(0, 'next', column([10, 10, 10])), 1)
  assert.equal(sortableStep(2, 'next', column([10, 10, 10])), 2)
})

test('a screen reader is offered only the moves that would move the row', () => {
  const names = (index: number, count: number) =>
    sortableActions(index, count).map((action) => action.name)
  assert.deepEqual(names(0, 3), ['moveDown', 'moveToBottom'])
  assert.deepEqual(names(1, 3), ['moveUp', 'moveToTop', 'moveDown', 'moveToBottom'])
  assert.deepEqual(names(2, 3), ['moveUp', 'moveToTop'])
  assert.deepEqual(names(0, 1), [])
  for (const action of sortableActions(1, 3)) assert.ok(hozoMessages[action.label])
  // Beside each other, the one before is not above.
  const beside = sortableActions(1, 3, 'grid')
  assert.deepEqual(beside[0], { name: 'moveUp', label: 'hozo.sortable.moveEarlier' })
  for (const action of beside) assert.ok(hozoMessages[action.label])
  assert.equal(sortableActionTarget('moveUp', 1, 3), 0)
  assert.equal(sortableActionTarget('moveDown', 1, 3), 2)
  assert.equal(sortableActionTarget('moveToTop', 2, 3), 0)
  assert.equal(sortableActionTarget('moveToBottom', 0, 3), 2)
  assert.equal(sortableActionTarget('activate', 1, 3), 1)
})

test('announcements name the row and count positions from one', () => {
  const { key, params } = sortableAnnouncement('moved', '/usr/bin', 2, 7)
  assert.equal(key, 'hozo.sortable.moved')
  assert.deepEqual(params, { label: '/usr/bin', position: 3, count: 7 })
  for (const event of ['lifted', 'moved', 'dropped', 'cancelled'] as const) {
    assert.ok(hozoMessages[sortableAnnouncement(event, 'a', 0, 1).key])
  }
})
