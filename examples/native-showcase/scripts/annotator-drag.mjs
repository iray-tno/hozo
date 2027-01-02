// Drags an `ImageAnnotator` region with a finger, inside a scroll view that could
// take the touch instead. Types and a browser cannot say who wins that on a device.

import assert from 'node:assert/strict'

export const ANNOTATOR_STORY = 'diagnostics-annotator-drag--default'

const said = (node) => node.AXLabel || node.text || node['content-desc'] || ''
const REGION = /^Zone\. Region from (\d+)%, (\d+)% to (\d+)%, (\d+)%$/
export const isRegion = (node) => REGION.test(said(node))

/** Where the region says it is, in percent of the image, and where it is on screen. */
export function readRegion(node) {
  const [left, top, right, bottom] = REGION.exec(said(node)).slice(1).map(Number)
  const [x0, y0, x1, y1] = node.rect
  return {
    at: { left, top, width: right - left, height: bottom - top },
    rect: node.rect,
    image: {
      width: ((x1 - x0) * 100) / (right - left),
      height: ((y1 - y0) * 100) / (bottom - top),
    },
  }
}

const near = (actual, expected, what) => {
  for (const key of Object.keys(expected))
    assert.ok(
      Math.abs(actual[key] - expected[key]) <= 4,
      `${what}: ${key} is ${actual[key]}%, not about ${expected[key]}%`,
    )
}

/**
 * @param {{
 *   story: (id: string, expected: string) => Promise<unknown>,
 *   waitFor: (predicate: (node: object) => boolean, description: string) => Promise<object>,
 *   isText: (text: string) => (node: object) => boolean,
 *   swipe: (from: number[], to: number[]) => Promise<void>,
 *   screenshot: (name: string) => void,
 *   record: (name: string, details: object) => void,
 * }} device
 */
export async function exerciseAnnotatorDrag(device) {
  const region = async () => readRegion(await device.waitFor(isRegion, 'the region'))
  const changes = (count) =>
    device.waitFor(device.isText(`Changes: ${count}`), `${count} changes handed on`)
  await device.story(ANNOTATOR_STORY, 'Changes: 0')

  // Mostly down, the way the scroll view would go.
  const first = await region()
  const { width, height } = first.image
  const [x0, y0, x1, y1] = first.rect
  const middle = [(x0 + x1) / 2, (y0 + y1) / 2]
  await device.swipe(middle, [middle[0] + width * 0.1, middle[1] + height * 0.3])
  await changes(1)
  const moved = await region()
  near(moved.at, { left: 20, top: 40, width: 30, height: 30 }, 'dragged')

  // The corner, whose mark is a little inside it.
  const [, , right, bottom] = moved.rect
  const corner = [right - width * 0.03, bottom - width * 0.03]
  await device.swipe(corner, [corner[0] + width * 0.2, corner[1] + height * 0.2])
  await changes(2)
  const resized = await region()
  near(resized.at, { left: 20, top: 40, width: 50, height: 50 }, 'resized')
  device.screenshot('annotator-dragged')

  // From the image beside the region the page scrolls, and nothing is placed.
  const beside = [resized.rect[2] + width * 0.15, resized.rect[1] + height * 0.3]
  await device.swipe(beside, [beside[0], beside[1] - height * 0.5])
  const scrolled = await region()
  assert.deepEqual(scrolled.at, resized.at, 'a scroll from the image moved the region')
  const by = resized.rect[1] - scrolled.rect[1]
  assert.ok(by > height * 0.1, `a finger beside the region scrolled the page by ${by}`)
  device.record('a finger drags and resizes a region in a scroll view, and scrolls beside it', {
    moved: moved.at,
    resized: resized.at,
    scrolledBy: by,
  })
}
