import assert from 'node:assert/strict'
import test from 'node:test'
import {
  braidedTo,
  CYCLE,
  HOP,
  held,
  inCord,
  move,
  outOfCord,
  type Point,
  RISE,
  SLOTS,
  START,
  STRANDS,
  slotAngle,
} from './braid.ts'

const strands = Array.from({ length: STRANDS }, (_, strand) => strand)
const pairs = strands.flatMap((a) => strands.slice(a + 1).map((b) => [a, b]))
const neighbours = (a: number, b: number) => [1, STRANDS - 1].includes(b - a)
const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const slot = (value: number) => ((value - 1 + SLOTS * 100) % SLOTS) + 1

/** What a strand looks like at a moment, from well inside the cord to where it is held. */
function line(strand: number, now: number) {
  const end = braidedTo(strand, now)
  return [
    ...Array.from({ length: 70 }, (_, i) => inCord(strand, end - 7 + i / 10, now)),
    ...Array.from({ length: 41 }, (_, i) => outOfCord(strand, i / 40, now)),
  ]
}

test('the moves are those of the printed pattern, and go on by its rule', () => {
  // As printed: two moves, and then two more, from the slots the first four strands are in.
  const printed = [
    { 5: 19, 21: 3 },
    { 29: 11, 13: 27 },
  ]
  // "The numbers shift a little, but the moves are the same": strands sit two by
  // two, and it is always the one with the higher number that goes.
  const slots = new Set<number>([4, 5, 12, 13, 20, 21, 28, 29])
  assert.deepEqual(new Set(START), slots)
  for (let step = 0; step < 64; step++) {
    const going = [...slots].filter((at) => slots.has(slot(at - 1)))
    assert.equal(going.length, 4)
    // The pairs across from each other take turns.
    const moving = strands.filter((strand) => strand % CYCLE === step % CYCLE)
    const moves = Object.fromEntries(
      moving.map((strand) => {
        const { from } = move(strand, step)
        assert.ok(going.includes(slot(from)), `step ${step}: ${slot(from)} is not on top`)
        return [slot(from), slot(from + HOP)]
      }),
    )
    if (step < 2) assert.deepEqual(moves, printed[step])
    for (const [from, to] of Object.entries(moves)) {
      slots.delete(Number(from))
      assert.ok(!slots.has(to))
      slots.add(to)
    }
    assert.equal(slots.size, STRANDS)
  }
})

test('a strand is held in its slot, and only two move at a time, on opposite sides', () => {
  for (let now = 0.5; now < 12; now += 0.125) {
    const moving = strands.filter((strand) => {
      const { done } = move(strand, now)
      if (done === 0 || done === 1) {
        const { x, z } = held(strand, now)
        const angle = slotAngle(move(strand, now).from + HOP * done)
        assert.ok(Math.abs(Math.atan2(z, x) - Math.atan2(Math.sin(angle), Math.cos(angle))) < 1e-9)
      }
      return done > 0 && done < 1
    })
    if (now % 1 === 0.5) assert.deepEqual(moving, [], `at ${now}`)
    else {
      assert.equal(moving.length, 2)
      const [a, b] = moving.map((strand) => held(strand, now))
      assert.ok(Math.abs(a.x + b.x) < 1e-9 && Math.abs(a.z + b.z) < 1e-9 && a.y === b.y)
    }
  }
})

test('the disc and the cord turn together, so that a strand is braided in where it is moved', () => {
  for (let step = 0; step < 64; step++) {
    for (const strand of [step % CYCLE, (step % CYCLE) + CYCLE]) {
      const over = slotAngle(move(strand, step).from + HOP / 2)
      // Pointing out of the cord halfway through its move, and so along the sector it keeps to.
      const { x, z } = inCord(strand, step, step)
      const off = Math.atan2(z, x) - over
      const slots = (Math.atan2(Math.sin(off), Math.cos(off)) / (2 * Math.PI)) * SLOTS
      assert.ok(Math.abs(slots) < 0.26, `step ${step}: ${slots} slots off`)
    }
  }
})

test('every move takes a strand past its two neighbours and over nothing else', () => {
  for (let step = 0; step < 32; step++) {
    for (const strand of [step % CYCLE, (step % CYCLE) + CYCLE]) {
      const { from } = move(strand, step)
      const passed = strands.filter((other) => {
        if (other === strand || other % CYCLE === strand % CYCLE) return false
        const at = move(other, step)
        const ahead = (at.from + HOP * at.done - from + SLOTS * 100) % SLOTS
        return ahead > 0 && ahead < HOP
      })
      assert.deepEqual(passed.length, 2, `step ${step}, strand ${strand}`)
      for (const other of passed) {
        assert.ok(neighbours(Math.min(strand, other), Math.max(strand, other)))
      }
    }
  }
})

test('in the cord each strand is linked with its two neighbours and with no other', () => {
  // How often two strands go round each other: half of how often one is seen to
  // cross the other, counted by which way. In 72 steps the twist of the cord makes
  // five whole turns, so nothing is left over at the ends.
  const STEPS = 72
  const FINE = 16
  const lines = strands.map((strand) =>
    Array.from({ length: (STEPS + 8) * FINE }, (_, i) => inCord(strand, i / FINE - 4, 200)),
  )
  const round = (a: Point[], b: Point[]) => {
    let signs = 0
    for (let i = 4 * FINE; i < (STEPS + 4) * FINE; i++) {
      const [p, q] = [a[i], a[i + 1]]
      for (let j = i - 3 * FINE; j < i + 3 * FINE; j++) {
        const [r, s] = [b[j], b[j + 1]]
        const across = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x)
        const t = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / across
        const u = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / across
        if (!(t >= 0 && t < 1 && u >= 0 && u < 1)) continue
        signs += Math.sign(across * (p.z + t * (q.z - p.z) - r.z - u * (s.z - r.z)))
      }
    }
    return signs / 2
  }
  const alone = round(lines[0], lines[2])
  assert.equal(Math.abs(alone), 5, 'two that are not linked only turn with the cord')
  for (const [a, b] of pairs) {
    const links = (round(lines[a], lines[b]) - alone) * Math.sign(alone)
    // Once in each cycle, against the twist of the cord.
    const expected = neighbours(a, b) ? -STEPS / CYCLE : 0
    assert.ok(
      links === expected,
      `strands ${a} and ${b} are linked ${links} times, not ${expected}`,
    )
  }
})

test('no strand ever comes close to passing through another', () => {
  let closest = Number.POSITIVE_INFINITY
  for (let now = 0; now < CYCLE; now += 1 / 16) {
    const lines = strands.map((strand) => line(strand, now))
    for (const [a, b] of pairs) {
      for (const p of lines[a]) for (const q of lines[b]) closest = Math.min(closest, between(p, q))
    }
  }
  // They are 2 thick, and pressed flat where they meet.
  assert.ok(closest > 1.45, `two strands come within ${closest.toFixed(2)}`)
})

test('what is braided in stays as it is, and only comes down and turns', () => {
  const shape = (now: number) =>
    strands.flatMap((strand) =>
      Array.from({ length: 24 }, (_, i) => inCord(strand, 10 + i / 3, now)),
    )
  const [early, late] = [shape(30), shape(37.3)]
  for (let i = 0; i < early.length; i++) {
    assert.ok(Math.abs(early[i].y - late[i].y - 7.3 * RISE) < 1e-9)
    for (let j = 0; j < i; j += 17) {
      const change = between(early[i], early[j]) - between(late[i], late[j])
      assert.ok(Math.abs(change) < 1e-3, `two points of the cord moved apart by ${change}`)
    }
  }
})

test('a strand goes on out of the cord and to the hand without a kink', () => {
  const direction = (a: Point, b: Point) => {
    const length = between(a, b)
    return [(b.x - a.x) / length, (b.y - a.y) / length, (b.z - a.z) / length]
  }
  for (let now = 0; now < CYCLE; now += 1 / 16) {
    for (const strand of strands) {
      const end = braidedTo(strand, now)
      const last = inCord(strand, end, now)
      assert.ok(between(last, outOfCord(strand, 0, now)) < 1e-9)
      assert.ok(between(held(strand, now), outOfCord(strand, 1, now)) < 1e-9)
      const before = direction(inCord(strand, end - 0.01, now), last)
      const after = direction(last, outOfCord(strand, 0.005, now))
      const cos = before.reduce((sum, value, i) => sum + value * after[i], 0)
      assert.ok(cos > Math.cos(0.15), `strand ${strand} at ${now} turns ${Math.acos(cos)}`)
    }
  }
})

test('nothing jumps from one moment to the next', () => {
  const STEP = 1 / 200
  for (const strand of strands) {
    for (let now = 0; now < CYCLE * 2; now += STEP) {
      for (const amount of [0, 0.1, 0.5, 1]) {
        const moved = between(outOfCord(strand, amount, now), outOfCord(strand, amount, now + STEP))
        assert.ok(moved < 2, `strand ${strand} moves ${moved} at ${now}`)
      }
    }
  }
})
