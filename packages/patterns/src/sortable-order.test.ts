import assert from 'node:assert/strict'
import test from 'node:test'
import { offsetsToOrder, reordered } from './sortable-order.ts'

const column = (...heights: number[]) => {
  let y = 10
  return heights.map((height) => {
    const rect = { x: 0, y, width: 100, height }
    y += height + 8
    return rect
  })
}

test('only the same rows in another order are a reorder', () => {
  assert.equal(reordered(['a', 'b', 'c'], ['c', 'a', 'b']), true)
  assert.equal(reordered(['a', 'b'], ['a', 'b']), false)
  assert.equal(reordered(['a', 'b'], ['b']), false, 'one left')
  assert.equal(reordered(['a', 'b'], ['b', 'a', 'c']), false, 'one came')
  assert.equal(reordered(['a', 'b'], ['b', 'c']), false, 'one took the place of another')
})

test('rows of different sizes are sent to where the new order puts them', () => {
  // a 40, b 20, c 60, 8 apart from 10: turned round they are c 10, b 78, a 106.
  const offsets = offsetsToOrder(column(40, 20, 60), ['a', 'b', 'c'], ['c', 'b', 'a'], 'vertical')
  assert.deepEqual(Object.fromEntries(offsets), {
    a: { x: 0, y: 96 },
    b: { x: 0, y: 20 },
    c: { x: 0, y: -76 },
  })
})

test('a cell of a grid is sent to the place of the one it replaces', () => {
  const rects = [0, 1, 2, 3].map((at) => ({
    x: (at % 2) * 50,
    y: Math.floor(at / 2) * 50,
    width: 40,
    height: 40,
  }))
  const offsets = offsetsToOrder(rects, ['a', 'b', 'c', 'd'], ['d', 'b', 'a', 'c'], 'grid')
  assert.deepEqual(Object.fromEntries(offsets), {
    a: { x: 0, y: 50 },
    b: { x: 0, y: 0 },
    c: { x: 50, y: 0 },
    d: { x: -50, y: -50 },
  })
})
