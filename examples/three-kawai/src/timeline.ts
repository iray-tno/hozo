import { SHAPES, type Shape } from './ways.ts'

/** How long a shape is left alone once it has closed. */
export const REST = 2.6
/** From when it begins to open until the next one has closed. */
const CHANGE: Record<Shape, number> = { frame: 5.6, chair: 7.2, cube: 5.6 }
/** How long the joints take to open, and to close. */
const OPENING = 1.7
const CLOSING = 1.5
/** The timbers begin to turn when they are out of each other, before the joints are all the way open. */
const EARLY = 0.62

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
/** From 0 at one time to 1 at the other, starting and stopping gently. */
function ease(time: number, from: number, to: number) {
  const x = clamp01((time - from) / (to - from))
  return x * x * x * (x * (x * 6 - 15) + 10)
}

const STARTS = SHAPES.map((_, i) =>
  SHAPES.slice(0, i).reduce((sum, shape) => sum + REST + CHANGE[shape], 0),
)
/** Once through all the shapes. */
export const ROUND = SHAPES.reduce((sum, shape) => sum + REST + CHANGE[shape], 0)

/** When a shape has closed, and when it begins to open again. */
export function stayOf(shape: Shape): readonly [from: number, to: number] {
  const start = STARTS[SHAPES.indexOf(shape)]
  return [start, start + REST]
}

export interface Moment {
  /** The shape it was last. */
  shape: Shape
  /** How far it is on the way to the next one, 0 to 1. */
  along: number
  /** How far the joints are open, 0 to 1. */
  open: number
  /** How much light is left in the seams, which shut it in when they close. */
  ember: number
}

export function momentAt(clock: number): Moment {
  const i = STARTS.filter((start) => start <= clock).length - 1
  const shape = SHAPES[i]
  const time = clock - STARTS[i] - REST
  const end = CHANGE[shape]
  return {
    shape,
    along: ease(time, OPENING * EARLY, end - CLOSING * EARLY),
    open: ease(time, 0, OPENING) * (1 - ease(time, end - CLOSING, end)),
    ember: ease(time, end - 0.4, end) + Math.exp(-2.2 * (time + REST)),
  }
}
