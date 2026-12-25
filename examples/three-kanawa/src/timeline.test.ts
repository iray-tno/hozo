import assert from 'node:assert/strict'
import test from 'node:test'
import {
  KANAWA_STEPS,
  keyOut,
  lightInside,
  movedOn,
  placeTimber,
  ROUND,
  restOf,
  seenThrough,
  sinceBlow,
  stepAt,
  upClose,
} from './timeline.ts'

const FRAME = 1 / 60
// Half a frame off, so that rounding never decides which side of a blow one is on.
const frames = Array.from({ length: Math.round(ROUND / FRAME) }, (_, i) => (i + 0.5) * FRAME)

/** Everything that a moment of the round decides. */
const all = (time: number) => [
  ...Object.values(placeTimber(time)),
  keyOut(time),
  movedOn(time),
  upClose(time),
  seenThrough(time),
  lightInside(time),
]
const apart = (a: number[], b: number[]) => Math.max(...a.map((value, i) => Math.abs(value - b[i])))

test('the steps follow one another, and each is at rest by the time it is reached', () => {
  const seen = frames.map(stepAt).filter((step, i, steps) => step !== steps[i - 1])
  assert.deepEqual(seen, [...KANAWA_STEPS])
  for (const step of KANAWA_STEPS) {
    assert.equal(stepAt(restOf(step)), step)
    const [before, at] = [all(restOf(step) - FRAME), all(restOf(step))]
    assert.ok(apart(before, at) < 1e-3, `${step} stops short by ${apart(before, at)}`)
  }
})

test('nothing jumps, except the key when it is struck', () => {
  for (const time of frames.slice(1)) {
    const [before, after] = [placeTimber(time - FRAME), placeTimber(time)]
    // In widths of the timber: a third of one in a frame is fast, but still a movement.
    const moved = Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)
    assert.ok(moved < 0.35, `the timber jumped ${moved} at ${time}s`)
    assert.ok(Math.abs(after.roll - before.roll) < 0.1, `the timber span round at ${time}s`)
    assert.ok(movedOn(time) - movedOn(time - FRAME) < 0.02)
  }
})

test('every blow drives the key on and squeezes the joint, until both are home', () => {
  const blows = frames.filter((time) => sinceBlow(time) < sinceBlow(time - FRAME))
  assert.equal(blows.length, 3)
  let [key, gap] = [keyOut(blows[0] - FRAME), placeTimber(blows[0] - FRAME).x]
  assert.ok(gap > 0.02, 'there is something left to close')
  for (const blow of blows) {
    const after = blow + 0.3
    assert.ok(keyOut(after) < key - 0.2)
    assert.ok(placeTimber(after).x < gap - 0.005)
    key = keyOut(after)
    gap = placeTimber(after).x
  }
  assert.ok(Math.abs(key) < 1e-9 && Math.abs(gap) < 1e-9, `${key} and ${gap} are left`)
})

test('the light is out before the timbers meet and once they are locked', () => {
  assert.equal(lightInside(restOf('apart')), 0)
  assert.ok(lightInside(restOf('beside')) > 0.95)
  assert.ok(lightInside(restOf('locked')) < 1e-3)
  assert.equal(seenThrough(restOf('home')), 0)
  assert.ok(Math.max(...frames.map(seenThrough)) > 0.999, 'and then the joint can be seen into')
  assert.equal(seenThrough(restOf('locked')), 0)
})

test('a round ends as the next one begins, with the finished joint in the middle', () => {
  assert.equal(movedOn(0), 0)
  assert.equal(movedOn(ROUND), 1)
  assert.equal(upClose(0), upClose(ROUND))
  assert.equal(seenThrough(0), seenThrough(ROUND))
  assert.ok(Math.abs(lightInside(0) - lightInside(ROUND)) < 1e-6)
})
