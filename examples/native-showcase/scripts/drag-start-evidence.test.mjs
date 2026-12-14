import assert from 'node:assert/strict'
import test from 'node:test'
import { measureDragStart, outcome, readBacklog, SWIPES, slopTime } from './drag-start-evidence.mjs'

const tree = (order, offset = 0) => [
  ...order.map((name, index) => ({
    'content-desc': `Move ${name}`,
    rect: [0, index * 100 - offset, 80, index * 100 - offset + 80],
  })),
  { text: `First: ${order[0]}, last: ${order.at(-1)}` },
]
const TASKS = ['Task 1', 'Task 2', 'Task 3', 'Task 4']

test('a swipe is told apart by what it left: a new order, a moved list, or neither', () => {
  const before = readBacklog(tree(TASKS))
  assert.deepEqual(
    before.handles.map((node) => node['content-desc']),
    ['Move Task 1', 'Move Task 2', 'Move Task 3', 'Move Task 4'],
  )
  const dragged = readBacklog(tree(['Task 3', 'Task 1', 'Task 2', 'Task 4']))
  assert.equal(outcome(before, dragged), 'drag')
  assert.equal(outcome(before, readBacklog(tree(TASKS, 60))), 'scroll')
  assert.equal(outcome(before, readBacklog(tree(TASKS))), 'neither')
  assert.throws(() => readBacklog([]), /summary/)
})

test('every speed is tried the same number of times and counted, not asserted', async () => {
  const swipes = []
  let state = tree(TASKS)
  const results = await measureDragStart(
    {
      density: 2,
      reset: () => {
        state = tree(TASKS)
        return readBacklog(state)
      },
      read: () => readBacklog(state),
      swipe: (_x, from, to, duration) => {
        swipes.push(duration)
        assert.ok(to < from)
        state = duration < 200 ? tree(TASKS, 60) : tree(['Task 3', 'Task 1', 'Task 2', 'Task 4'])
      },
      log: () => {},
    },
    2,
  )
  assert.equal(swipes.length, SWIPES.length * 2)
  assert.deepEqual(
    results.map(({ drag, scroll }) => [drag, scroll]),
    SWIPES.map((duration) => (duration < 200 ? [0, 2] : [2, 0])),
  )
  assert.equal(slopTime(100, -200, 2), 8)
})
