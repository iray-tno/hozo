// Drags a `GanttChart` bar with a finger, along the way its chart scrolls. Types
// and a browser cannot say who wins that on a device.

import assert from 'node:assert/strict'

export const GANTT_STORY = 'diagnostics-gantt-drag--default'

const said = (node) => node.AXLabel || node.text || node['content-desc'] || ''
const BAR = /^(\w+), \w+, January (\d+), 2027 to \w+, January (\d+), 2027, (\d+) person-days?$/

/** What the bar says of itself, and where it is on screen. `null` for anything else. */
export function readBar(node) {
  const found = BAR.exec(said(node))
  if (!found) return null
  const [start, end, effort] = found.slice(2).map(Number)
  return { title: found[1], dates: { start, end, effort }, rect: node.rect }
}

/** @param {Parameters<typeof import('./annotator-drag.mjs').exerciseAnnotatorDrag>[0]} device */
export async function exerciseGanttDrag(device) {
  // The words under the chart are the same as the bar's once it has changed, and come after it.
  const bar = async (title) =>
    readBar(await device.waitFor((node) => readBar(node)?.title === title, `the bar ${title}`))
  const changes = (count) =>
    device.waitFor(device.isText(`Changes: ${count}`), `${count} changes handed on`)
  await device.story(GANTT_STORY, 'Changes: 0')

  const first = await bar('Held')
  const [x0, y0, x1, y1] = first.rect
  const day = (x1 - x0) / 2
  const y = (y0 + y1) / 2
  const middle = (x0 + x1) / 2
  await device.swipe([middle, y], [middle + 2 * day, y])
  await changes(1)
  const moved = await bar('Held')
  // Over the weekend, with the effort it had.
  assert.deepEqual(moved.dates, { start: 8, end: 11, effort: 2 }, 'dragged')

  // The grip is beside the bar.
  const grip = moved.rect[2] + day * 0.8
  await device.swipe([grip, y], [grip + 2 * day, y])
  await changes(2)
  const longer = await bar('Held')
  assert.deepEqual(longer.dates, { start: 8, end: 13, effort: 4 }, 'made longer')
  device.screenshot('gantt-dragged')

  // From a bar that is not chosen the chart scrolls, and nothing is changed.
  const other = await bar('Other')
  const from = [(other.rect[0] + other.rect[2]) / 2, (other.rect[1] + other.rect[3]) / 2]
  await device.swipe(from, [from[0] - 5 * day, from[1]])
  const scrolled = await bar('Other')
  assert.deepEqual(scrolled.dates, other.dates, 'a scroll from a bar moved it')
  const by = other.rect[0] - scrolled.rect[0]
  assert.ok(by > day, `a finger on a bar that is not chosen scrolled the chart by ${by}`)
  await changes(2)
  device.record('a finger drags and resizes the chosen bar of a chart, and scrolls from another', {
    moved: moved.dates,
    longer: longer.dates,
    scrolledBy: by,
  })
}
