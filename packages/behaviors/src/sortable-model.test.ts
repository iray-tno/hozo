import assert from 'node:assert/strict'
import test from 'node:test'
import { hozoMessages } from './i18n.ts'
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
  assert.equal(sortableDropIndex(rects, 0, 0), 0)
  // Centre 20 -> 59: not yet past row 1's centre (60).
  assert.equal(sortableDropIndex(rects, 0, 39), 0)
  assert.equal(sortableDropIndex(rects, 0, 41), 1)
  assert.equal(sortableDropIndex(rects, 0, 500), 3)
  assert.equal(sortableDropIndex(rects, 3, -41), 2)
  assert.equal(sortableDropIndex(rects, 3, -500), 0)
})

test('the drop position reads centres, so rows of different heights are crossed at their middle', () => {
  const rects = column([20, 100, 20])
  // Row 0's centre is 10; row 1's is 70.
  assert.equal(sortableDropIndex(rects, 0, 59), 0)
  assert.equal(sortableDropIndex(rects, 0, 61), 1)
})

test('the other rows slide by the lifted row’s size and keep the gaps between slots', () => {
  const rects = column([40, 40, 40, 40], 8)
  // Row 0 to slot 2: rows 1 and 2 move up one slot (48), row 0 down two.
  assert.deepEqual(sortableOffsets(rects, 0, 2), [96, -48, -48, 0])
  assert.deepEqual(sortableOffsets(rects, 3, 1), [0, 48, 48, -96])
  assert.deepEqual(sortableOffsets(rects, 2, 2), [0, 0, 0, 0])
})

test('with rows of different heights each lands where the new order would lay it out', () => {
  const rects = column([20, 60, 30], 4, 100)
  // New order: 1, 2, 0 -> tops 100, 164, 198.
  assert.deepEqual(sortableOffsets(rects, 0, 2), [98, -24, -24])
})

test('a horizontal list reads x and width', () => {
  const rects: SortableRect[] = [0, 50, 100].map((x) => ({ x, y: 0, width: 50, height: 10 }))
  assert.equal(sortableDropIndex(rects, 0, 60, 'x'), 1)
  assert.deepEqual(sortableOffsets(rects, 0, 1, 'x'), [50, -50, 0])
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
  assert.deepEqual(sortableKeyAction({ key: 'ArrowRight' }, true, 'x'), {
    action: 'next',
    consume: true,
  })
  assert.equal(sortableKeyAction({ key: 'ArrowDown' }, true, 'x'), undefined)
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
  assert.equal(sortableStep(0, 'previous', 3), 0)
  assert.equal(sortableStep(0, 'next', 3), 1)
  assert.equal(sortableStep(2, 'next', 3), 2)
})

test('a screen reader is offered only the moves that would move the row', () => {
  const names = (index: number, count: number) =>
    sortableActions(index, count).map((action) => action.name)
  assert.deepEqual(names(0, 3), ['moveDown', 'moveToBottom'])
  assert.deepEqual(names(1, 3), ['moveUp', 'moveToTop', 'moveDown', 'moveToBottom'])
  assert.deepEqual(names(2, 3), ['moveUp', 'moveToTop'])
  assert.deepEqual(names(0, 1), [])
  for (const action of sortableActions(1, 3)) assert.ok(hozoMessages[action.label])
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
