// How often a drag starts when the finger is already moving as it lands, in a
// ScrollView that could take the touch instead (#2728). React Native decides
// who owns the touch in JS, while Android's ScrollView decides by itself once
// the finger has crossed the touch slop, so the count depends on how long the
// finger takes to cross it. This measures; it does not gate.

import assert from 'node:assert/strict'

export const DRAG_STORY = 'patterns-shared-showcase--reorder-long'
export const TRIALS = 20
/** Swipe durations in ms; the distance is the same two rows every time. */
export const SWIPES = [50, 100, 200, 400, 800]
/** Android's default touch slop, in dp. */
const SLOP = 8

const text = (node) => node.text || node['content-desc'] || ''

/**
 * The list as it is on screen: its summary, and the handles top to bottom.
 * uiautomator keeps rows that are scrolled out, with their bounds clipped to
 * the box until top and bottom cross over, so only whole handles count.
 */
export function readBacklog(nodes) {
  const summary = nodes.map(text).find((value) => value.startsWith('First: '))
  assert.ok(summary, 'the backlog does not show its summary')
  const height = ({ rect }) => rect[3] - rect[1]
  const all = nodes.filter((node) => /^Move Task \d+$/.test(text(node)) && node.rect)
  const whole = Math.max(...all.map(height))
  const handles = all
    .filter((node) => height(node) > 0 && height(node) >= whole - 1)
    .sort((a, b) => a.rect[1] - b.rect[1])
  return { summary, handles }
}

/** Whether the box is scrolled to its start: the first task is whole on screen. */
export const atTop = ({ summary, handles }) =>
  handles.length > 0 && summary.startsWith(`First: ${text(handles[0]).slice('Move '.length)},`)

/** What a swipe on a handle did. */
export function outcome(before, after) {
  if (after.summary !== before.summary) return 'drag'
  // A drag that fell short of the first place still changed the order.
  const names = ({ handles }) => handles.map(text)
  const shared = (a, b) => names(a).filter((name) => names(b).includes(name))
  if (shared(before, after).join() !== shared(after, before).join()) return 'drag'
  const top = ({ handles }) => [text(handles[0]), handles[0].rect[1]].join()
  return top(after) === top(before) ? 'neither' : 'scroll'
}

/** How long a steady swipe takes to cross the touch slop, in ms. */
export const slopTime = (duration, distance, density) =>
  Math.round((duration * SLOP * density) / Math.abs(distance))

export async function measureDragStart(driver, trials = TRIALS) {
  const results = []
  for (const duration of SWIPES) {
    const counts = { drag: 0, scroll: 0, neither: 0 }
    let crossed
    for (let trial = 0; trial < trials; trial++) {
      const before = await driver.reset()
      assert.ok(atTop(before), 'the backlog did not scroll back to its start')
      assert.ok(before.handles.length >= 3, 'the backlog shows fewer than three handles')
      const [first, , third] = before.handles
      const x = Math.round((third.rect[0] + third.rect[2]) / 2)
      const from = Math.round((third.rect[1] + third.rect[3]) / 2)
      // Past the first row's centre, so a drag makes this row the first.
      const to = Math.round((first.rect[1] + first.rect[3]) / 2) - 8
      crossed = slopTime(duration, to - from, driver.density)
      await driver.swipe(x, from, to, duration)
      counts[outcome(before, await driver.read())] += 1
    }
    results.push({ duration, slopTime: crossed, trials, ...counts })
    driver.log(
      `swipe ${duration} ms (slop crossed at ~${crossed} ms): ${counts.drag}/${trials} dragged, ` +
        `${counts.scroll} scrolled, ${counts.neither} neither`,
    )
  }
  return results
}
