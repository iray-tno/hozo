/**
 * Eight strands of silk, and the cord they make.
 *
 * The moves are those of a printed pattern for a disc with 32 numbered slots;
 * the README says which. Every step two opposite strands are taken over the
 * middle, 14 slots on, and the rest stay where they are. Each strand has its turn
 * one step after its neighbour, and every fourth step.
 *
 * Seen from the cord, a strand therefore keeps to a sector of its own. It crosses
 * the inside past both its neighbours, comes back along the outside past the same
 * two, and that loop, once pulled tight, is all there is to know about its shape.
 *
 * Lengths are in half the thickness of a strand. `y` is up, out of the cord and
 * towards the strands still to be braided. Angles run clockwise seen from above,
 * as the numbers on the disc do. Time is in steps: a move takes from half a step
 * before a whole number to half a step after it.
 */

/** The slot each strand is taken from first, in the order of the sectors. */
export const START = [5, 13, 20, 28, 21, 29, 4, 12] as const
export const STRANDS = START.length
export const SLOTS = 32
/** How many slots on a strand is taken. */
export const HOP = 14
/** Steps from one move of a strand to its next. */
export const CYCLE = 4
/** How much longer a step makes the cord. */
export const RISE = 1.25

const SLOT = (2 * Math.PI) / SLOTS
/** The slots a strand is in lead round the disc by this much a step. */
const LEAD = (HOP / CYCLE) * SLOT
/** The tight cord is twisted by this much a step. The rest of the lead turns the cord. */
const TWIST = (25 * Math.PI) / 180

export interface Point {
  x: number
  y: number
  z: number
}

/**
 * The loop of a strand in its sector: outwards, along the cord, and around it.
 * 0 is the middle of its move, when it is furthest inside, and `CYCLE` is the next.
 *
 * Pulled tight, on a computer, by strands that cannot pass through each other, it
 * comes out as hardly more than one turn of a coil. These four numbers are the
 * coil that keeps the strands furthest apart in a cord of this size.
 */
function loop(time: number) {
  const turn = (time * 2 * Math.PI) / CYCLE
  return {
    out: 2.56 - 0.97 * Math.cos(turn),
    along: -1.06 * Math.sin(turn),
    around: 1.11 * Math.sin(turn),
  }
}

/** The last steps are still loose. */
const LOOSE = { by: 0.25, steps: 1.6 }

/**
 * Where the part of a strand that was braided in at `made` is `now`. The cord
 * comes down as it grows, so that the next step always happens at the same height.
 */
export function inCord(strand: number, made: number, now: number): Point {
  const { out, along, around } = loop(made - strand)
  const turned = (strand * Math.PI) / 4 + made * TWIST + now * (LEAD - TWIST)
  const size = 1 + LOOSE.by * Math.exp((made - now) / LOOSE.steps)
  const cos = Math.cos(turned) * size
  const sin = Math.sin(turned) * size
  return {
    x: cos * out - sin * around,
    y: (made - now) * RISE + along,
    z: sin * out + cos * around,
  }
}

/** The angle of a slot. The middle between 12 and 13 is to the right. */
export function slotAngle(slot: number) {
  // Moves are 8 and 7 slots after each other in turn; a quarter is what evens it out.
  return (slot - 12.25) * SLOT
}

/** The last move of a strand that has begun: from which slot, and how much of it is done. */
export function move(strand: number, now: number) {
  const first = strand % CYCLE
  const turn = Math.floor((now - first + 0.5) / CYCLE)
  const done = Math.min(1, now - first - turn * CYCLE + 0.5)
  return { from: START[strand] + turn * HOP, done }
}

const EDGE = { radius: 82, height: 22, lift: 50 }

/** Where a strand is held: in its slot, or by the hand that takes it to the next one. */
export function held(strand: number, now: number): Point {
  const { from, done } = move(strand, now)
  // Straight over, beside the middle, as the arrows in the pattern go.
  const a = slotAngle(from)
  const b = slotAngle(from + HOP)
  return {
    x: EDGE.radius * (Math.cos(a) * (1 - done) + Math.cos(b) * done),
    y: EDGE.height + EDGE.lift * Math.sin(Math.PI * done),
    z: EDGE.radius * (Math.sin(a) * (1 - done) + Math.sin(b) * done),
  }
}

/**
 * How far a strand is braided in. The longer ago its move was, the more of the
 * others lie on it, and the lower it comes out of the cord. This much of a
 * difference is what lets the moving strand pass over them.
 */
export function braidedTo(strand: number, now: number) {
  return now - 0.65 + 0.45 * Math.sin(((now - strand - 0.4) * 2 * Math.PI) / CYCLE)
}

/** A strand from where it comes out of the cord, at 0, to where it is held, at 1. */
export function outOfCord(strand: number, amount: number, now: number): Point {
  const made = braidedTo(strand, now)
  const from = inCord(strand, made, now)
  const before = inCord(strand, made - 0.05, now)
  const to = held(strand, now)
  // It goes on as it was going, and then bends over to the edge.
  const on = 3.8 / Math.hypot(from.x - before.x, from.y - before.y, from.z - before.z)
  const u = amount
  const v = 1 - amount
  const [a, b, c, d] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]
  return {
    x: a * from.x + b * (from.x + (from.x - before.x) * on) + c * to.x * 0.17 + d * to.x,
    y: a * from.y + b * (from.y + (from.y - before.y) * on + 0.35) + c * to.y * 0.32 + d * to.y,
    z: a * from.z + b * (from.z + (from.z - before.z) * on) + c * to.z * 0.17 + d * to.z,
  }
}
