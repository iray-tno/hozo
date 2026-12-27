/**
 * How solid bars are woven.
 *
 * Every bar has a notch wherever another crosses it, on the side of that one, and
 * two thirds of its depth deep. Half would fill the crossing. Two thirds leaves a
 * third of nothing in the middle of it, and by that much the bars across can be
 * moved out of line. Those that the next upright bar goes in front of are pushed
 * back, the others are pulled out, and between them there is room to slide it in
 * over their full depth, as the shuttle goes through the shed of a loom. Then they
 * move back into line, and further, for the one after it.
 *
 * Lengths are in thirds of the depth of a bar. `x` runs along the bars across,
 * from the finished lattice to the end that is still open, `y` up and `z` out of
 * the lattice. Time is in upright bars: bar `n` is in its place at `n`, and `x` is
 * where it is then, seen from the middle of the last two.
 */
export const DEPTH = 3
export const WIDTH = 3
/** From the middle of a bar to the middle of the next. */
export const PITCH = 3.9
/** What is left of a bar at a notch. The rest of its third is what it takes to slide. */
export const WEB = 0.94

/** This much of a step the bars across take to change places. */
const CHANGE = 0.44
/** The next bar sets off before they have: it is wider open where it comes in. */
const LEAVES = 0.24
const ARRIVES = 0.96
/** From how far away. */
export const AWAY = 19 * PITCH
/**
 * The bars across are free from here on. Before it, so much of the finished lattice
 * bends along with them. A bar that has just arrived is on both sides of the place.
 */
export const FREE = PITCH / 4
const HOLD = 4.5 * PITCH

const ease = (value: number) => {
  const part = Math.min(1, Math.max(0, value))
  return part * part * (3 - 2 * part)
}

/** The bar that is woven in next, or is just being woven in. */
export const nextBar = (now: number) => Math.floor(now) + 1

/** Where the place of an upright bar is. The lattice moves on by one in every step. */
export const placeOf = (column: number, now: number) => (column - now + 0.5) * PITCH

/** Where the bar itself is, on its way there. */
export function columnAt(column: number, now: number) {
  const part = Math.min(1, Math.max(0, (now - (column - 1) - LEAVES) / (ARRIVES - LEAVES)))
  return placeOf(column, now) + AWAY * (1 - part) ** 3
}

/** How far out of line a bar across is at `x`, in the direction that it is moved. */
export function bend(x: number) {
  const part = Math.max(0, 1 + (x - FREE) / HOLD)
  return part < 1 ? part ** 2 : 2 * part - 1
}

/**
 * In which direction, from -1 for back to 1 for front, and how much of the way.
 * `before` and `after` say whether the last upright bar and the next go in front.
 */
export function sideOf(now: number, before: boolean, after: boolean) {
  const part = ease((now - Math.floor(now)) / CHANGE)
  const from = before ? -1 : 1
  // Also where it is to stay on its side, a bar goes back into line in between.
  if (before === after) return from * (1 - 0.7 * Math.sin(Math.PI * part) ** 2)
  return from * (1 - 2 * part)
}
