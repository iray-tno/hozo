import assert from 'node:assert/strict'
import test from 'node:test'
import { createLattice } from './lattice.ts'
import { createMotion, EMPTY } from './motion.ts'

const { cells } = createLattice(6, 2)
const STEP = 1 / 60

/** Step until nothing moves, telling `watch` after each step. Returns the seconds it took. */
function run(motion: ReturnType<typeof createMotion>, watch = () => {}, step = STEP) {
  for (let steps = 1; steps < 60 / step; steps++) {
    const moving = motion.advance(step)
    watch()
    if (!moving) return steps * step
  }
  throw new Error('still moving after a minute')
}

test('a wave turns every cell once, the nearest first, and then it is over', () => {
  const motion = createMotion(cells)
  assert.deepEqual(new Set(motion.to), new Set([EMPTY]))
  assert.equal(motion.advance(STEP), false, 'nothing moves before anything is sent')
  const [x, y] = [-1.5, 0.4]
  const started: number[] = []
  motion.send(2, x, y)
  run(motion, () => {
    cells.forEach((_, i) => {
      if (motion.from[i] !== motion.to[i] && !started.includes(i)) started.push(i)
    })
  })
  assert.equal(started.length, cells.length)
  const distances = started.map((i) => Math.hypot(cells[i].x - x, cells[i].y - y))
  // Cells reached within one step start together, so allow for that much.
  assert.ok(distances.every((d, i) => i === 0 || d > distances[i - 1] - 0.1))
  for (const state of [motion.from, motion.to]) assert.deepEqual(new Set(state), new Set([2]))
  assert.deepEqual(new Set(motion.change), new Set([0]))
  assert.equal(motion.brightness(x, y), 0)
  assert.equal(motion.advance(STEP), false)
})

test('the light reaches a cell before its leaves move, and never goes past full', () => {
  const motion = createMotion(cells)
  motion.settle(0)
  motion.send(1, 0, 0)
  const lit = new Set<number>()
  run(motion, () => {
    cells.forEach(({ x, y }, i) => {
      const light = motion.brightness(x, y)
      assert.ok(light >= 0 && light <= 1)
      if (light > 0) lit.add(i)
      if (motion.from[i] !== motion.to[i]) assert.ok(lit.has(i))
    })
  })
  assert.equal(lit.size, cells.length)
})

test('where two waves cross, the later one wins, and no cell is turned back half-way', () => {
  const motion = createMotion(cells)
  motion.settle(0)
  // The first has the whole length to cross and the second only half of it, so
  // the first is still arriving at cells when the second has come and gone.
  motion.send(1, -4, 0)
  for (let i = 0; i < 20; i++) motion.advance(STEP)
  motion.send(2, 0, 0)
  let to = motion.to.slice()
  let change = motion.change.slice()
  run(motion, () => {
    cells.forEach((_, i) => {
      if (change[i] > 0 && motion.change[i] > 0) assert.equal(motion.to[i], to[i])
    })
    to = motion.to.slice()
    change = motion.change.slice()
  })
  assert.deepEqual(new Set(motion.to), new Set([2]))
})

test('settling shows a pattern at once, and drops what was on its way', () => {
  const motion = createMotion(cells)
  motion.send(1, 0, 0)
  for (let i = 0; i < 60; i++) motion.advance(STEP)
  motion.settle(0)
  assert.deepEqual(new Set(motion.from), new Set([0]))
  assert.deepEqual(new Set(motion.change), new Set([0]))
  assert.equal(motion.brightness(0, 0), 0)
  assert.equal(motion.advance(STEP), false)
  // The next wave is still heard, whatever number the dropped ones had got to.
  motion.send(2, 0, 0)
  run(motion)
  assert.deepEqual(new Set(motion.to), new Set([2]))
})

test('it takes as long on a slow screen as on a fast one', () => {
  const seconds = [1 / 120, 1 / 20].map((step) => {
    const motion = createMotion(cells)
    motion.settle(0)
    motion.send(1, 0, 0)
    return run(motion, undefined, step)
  })
  assert.ok(Math.abs(seconds[0] - seconds[1]) < 0.11, `${seconds}`)
})
