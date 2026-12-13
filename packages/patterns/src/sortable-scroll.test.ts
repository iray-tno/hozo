import assert from 'node:assert/strict'
import test from 'node:test'
import { scrollOffsetForDrag } from './sortable-scroll.native.ts'

// A 400px view showing a 1000px list that starts 100px into its content.
const at = (offset: number) => ({
  view: { start: 200, end: 600 },
  list: { start: 100, end: 1100 },
  offset,
})

test('a drag at an edge scrolls by the time that passed', () => {
  assert.equal(scrollOffsetForDrag(at(300), 600, 50, 100), 390)
  assert.equal(scrollOffsetForDrag(at(300), 200, -50, 100), 210)
  assert.equal(scrollOffsetForDrag(at(300), 400, 50, 100), 300)
})

test('a row picked up beside an edge waits until it is dragged that way', () => {
  assert.equal(scrollOffsetForDrag(at(300), 600, 0, 100), 300)
  assert.equal(scrollOffsetForDrag(at(300), 600, -5, 100), 300)
})

test('it stops where the list ends, and never scrolls back to get there', () => {
  assert.equal(scrollOffsetForDrag(at(690), 600, 50, 100), 700)
  assert.equal(scrollOffsetForDrag(at(700), 600, 50, 100), 700)
  assert.equal(scrollOffsetForDrag(at(120), 200, -50, 100), 100)
  // Already showing more than the list: content below it, or above it.
  assert.equal(scrollOffsetForDrag(at(750), 600, 50, 100), 750)
  assert.equal(scrollOffsetForDrag(at(40), 200, -50, 100), 40)
})
