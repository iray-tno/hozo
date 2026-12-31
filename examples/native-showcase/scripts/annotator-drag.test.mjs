import assert from 'node:assert/strict'
import test from 'node:test'
import { exerciseAnnotatorDrag, isRegion, readRegion } from './annotator-drag.mjs'

/** A screen that does what the component should, or, with `broken`, scrolls instead. */
function screen({ broken = false } = {}) {
  const image = { x: 20, y: 200, width: 400, height: 300 }
  const zone = { x: 10, y: 10, width: 30, height: 30 }
  let changes = 0
  const node = () => {
    const x = image.x + zone.x * 4
    const y = image.y + zone.y * 3
    const { width, height } = zone
    return {
      AXLabel: `Zone. Region from ${zone.x}%, ${zone.y}% to ${zone.x + width}%, ${zone.y + height}%`,
      rect: [x, y, x + width * 4, y + height * 3],
    }
  }
  const recorded = []
  return {
    recorded,
    story: async () => {},
    isText: (text) => (candidate) => candidate.text === text,
    waitFor: async (predicate, what) => {
      const found = [node(), { text: `Changes: ${changes}` }].find(predicate)
      assert.ok(found, `missing ${what}`)
      return found
    },
    swipe: async ([x, y], [toX, toY]) => {
      const [left, top, right, bottom] = node().rect
      const inside = x > left && x < right && y > top && y < bottom
      if (broken || !inside) {
        image.y += toY - y
        return
      }
      const corner = x > right - 32 && y > bottom - 32
      zone[corner ? 'width' : 'x'] += Math.round((toX - x) / 4)
      zone[corner ? 'height' : 'y'] += Math.round((toY - y) / 3)
      changes += 1
    },
    screenshot: () => {},
    record: (_name, details) => recorded.push(details),
  }
}

test('the walk passes when a region follows the finger and the page scrolls beside it', async () => {
  const device = screen()
  await exerciseAnnotatorDrag(device)
  assert.deepEqual(device.recorded[0].moved, { left: 20, top: 40, width: 30, height: 30 })
})

test('the walk fails when the scroll view takes the drag', async () => {
  await assert.rejects(exerciseAnnotatorDrag(screen({ broken: true })), /missing 1 changes/)
})

test('a region is read from either platform, and not from the list under the image', () => {
  const text = 'Zone. Region from 10%, 20% to 40%, 60%'
  assert.ok(isRegion({ 'content-desc': text }))
  assert.ok(!isRegion({ text: `1. ${text}` }))
  const read = readRegion({ AXLabel: text, rect: [0, 0, 120, 120] })
  assert.deepEqual(read.image, { width: 400, height: 300 })
})
