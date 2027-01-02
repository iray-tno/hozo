import assert from 'node:assert/strict'
import test from 'node:test'
import { exerciseGanttDrag, readBar } from './gantt-drag.mjs'

const DAY = 40
const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// January 3, 2027 is a Sunday.
const name = (day) => `${names[(day - 3) % 7]}, January ${day}, 2027`
const works = (day) => (day - 3) % 7 !== 0 && (day - 3) % 7 !== 6

/** A chart that does what the component should, or, with `broken`, only scrolls. */
function screen({ broken = false } = {}) {
  const bars = [
    { title: 'Held', start: 6, end: 7, y: 200 },
    { title: 'Other', start: 12, end: 14, y: 260 },
  ]
  let left = 300
  let changes = 0
  const effort = ({ start, end }) => {
    let days = 0
    for (let day = start; day <= end; day++) days += works(day) ? 1 : 0
    return days
  }
  const node = (bar) => ({
    'content-desc': `${bar.title}, ${name(bar.start)} to ${name(bar.end)}, ${effort(bar)} person-days`,
    rect: [left + (bar.start - 4) * DAY, bar.y, left + (bar.end - 3) * DAY, bar.y + 40],
  })
  const recorded = []
  return {
    recorded,
    story: async () => {},
    isText: (text) => (candidate) => candidate.text === text,
    waitFor: async (predicate, what) => {
      const found = [...bars.map(node), { text: `Changes: ${changes}` }].find(predicate)
      assert.ok(found, `missing ${what}`)
      return found
    },
    swipe: async ([x, y], [toX]) => {
      const held = bars[0]
      const [start, top, end, bottom] = node(held).rect
      const days = Math.round((toX - x) / DAY)
      if (broken || y < top || y > bottom) {
        left += toX - x
        return
      }
      if (x > end) held.end += days
      else if (x > start) {
        const needed = effort(held)
        held.start += days
        held.end = held.start
        while (effort(held) < needed) held.end += 1
      }
      changes += 1
    },
    screenshot: () => {},
    record: (_name, details) => recorded.push(details),
  }
}

test('the walk passes when a bar follows the finger and the chart scrolls from another', async () => {
  const device = screen()
  await exerciseGanttDrag(device)
  assert.deepEqual(device.recorded[0].moved, { start: 8, end: 11, effort: 2 })
})

test('the walk fails when the chart takes the drag', async () => {
  await assert.rejects(exerciseGanttDrag(screen({ broken: true })), /missing 1 changes/)
})

test('a bar is read from either platform', () => {
  const text = 'Held, Friday, January 8, 2027 to Monday, January 11, 2027, 1 person-day'
  assert.deepEqual(readBar({ AXLabel: text })?.dates, { start: 8, end: 11, effort: 1 })
  assert.equal(readBar({ text: 'Friday, January 8, 2027 to Monday, January 11, 2027' }), null)
})
