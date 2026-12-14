import assert from 'node:assert/strict'
import { test } from 'node:test'
import { marks, trail } from './popup-trail.mjs'

// 60 frames a second, the map moving 240 points at 600 points a second.
const path = (time) => Math.min(Math.max(time - 200, 0) * 0.6, 240)
const recording = (popupAt) =>
  Array.from({ length: 90 }, (_, i) => {
    const time = (i * 1000) / 60
    return { time, map: { x: 0, y: 300 + path(time) }, popup: { x: 0, y: 280 + popupAt(time) } }
  })

test('a popup a fixed time behind the map is reported as that delay', () => {
  const seen = trail(recording((time) => path(time - 50)))
  assert.ok(Math.abs(seen.delay - 50) <= 2, `delay ${seen.delay}`)
  assert.equal(seen.furthest, 30)
  assert.ok(seen.unexplained < 3)
  assert.equal(seen.atRest, 0)
})

test('a popup moving with the map trails nothing', () => {
  const seen = trail(recording(path))
  assert.deepEqual([seen.delay, seen.furthest, seen.unexplained], [0, 0, 0])
})

test('a popup that waits for the map to stop is not a delay', () => {
  const seen = trail(recording((time) => (time > 700 ? 240 : 0)))
  assert.equal(seen.furthest, 240)
  assert.equal(seen.popupMoves, 1)
  assert.ok(seen.unexplained > 60)
})

test('the marks are found by colour, and a speck is not a mark', () => {
  const pixels = Buffer.alloc(40 * 40 * 3, 255)
  const fill = (left, top, size, colour) => {
    for (let y = top; y < top + size; y += 1) {
      for (let x = left; x < left + size; x += 1) pixels.set(colour, (y * 40 + x) * 3)
    }
  }
  fill(2, 4, 9, [0, 255, 0])
  fill(30, 30, 2, [255, 0, 255])
  const found = marks(pixels, 40, 40)
  assert.deepEqual([found.popup.x, found.popup.y], [6, 8])
  assert.equal(found.map, undefined)
})
