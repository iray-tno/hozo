import { closed, JOINTS, THIRD } from './ring.ts'

// Eight of these timbers make three closed rings and no other: a frame of three by
// one, a chair whose seat is two by one, and a line around a cube that comes to every
// corner once.

export const SHAPES = ['frame', 'chair', 'cube'] as const
export type Shape = (typeof SHAPES)[number]

/** How far each joint is open while the timbers turn. Up to 0.58 they are still in each other. */
export const OPEN = 0.95

/** Thirds of a turn of the four joints on this side, for the way from each shape to the next. */
const ENDS: Record<Shape, readonly [from: readonly number[], to: readonly number[]]> = {
  frame: [
    [0, 2, 1, 0],
    [1, 3, 1, 1],
  ],
  chair: [
    [1, 0, 1, 1],
    [-1, -1, 1, 1],
  ],
  cube: [
    [2, 2, 1, 1],
    [3, 2, 1, 0],
  ],
}

/** How each shape lies on the floor: a turn about the line across the mirror. */
const LYING: Record<Shape, number> = { frame: 0, chair: -Math.PI / 2, cube: Math.PI / 2 }

/**
 * Where the four joints are at four moments in between, first their turns and then
 * their gaps. A search found them: no timber meets another on these ways, the ring
 * never has to open far, and nothing hurries. The last number is how the ring lies as
 * a whole. It turns itself over with what its timbers do, as a falling cat does.
 */
const BETWEEN: Record<Shape, readonly (readonly number[])[]> = {
  frame: [
    [0.43, 4.68, 2.4, 0.43, 0.8, 0.9, 0.9, 0.8, -0.635],
    [0.85, 5.17, 2.5, 0.85, 0.81, 0.81, 0.8, 0.8, -1.065],
    [1.27, 5.57, 2.47, 1.27, 0.83, 0.81, 0.8, 0.8, -1.326],
    [1.7, 5.91, 2.34, 1.67, 0.92, 0.81, 0.85, 0.82, -1.491],
  ],
  chair: [
    [1.35, -0.63, 2.48, 1.35, 0.85, 0.81, 0.85, 0.8, -1.344],
    [0.61, -1.33, 2.55, 0.69, 0.81, 0.8, 1.0, 0.99, -0.82],
    [-0.42, -2.31, 2.55, 0.6, 0.8, 0.8, 1.34, 0.89, 0.34],
    [-1.32, -2.48, 2.49, 1.33, 0.77, 0.93, 1.52, 0.79, 0.948],
  ],
  cube: [
    [4.55, 3.94, 2.35, 1.74, 0.81, 1.13, 1.02, 0.81, 1.265],
    [4.97, 3.79, 2.48, 1.3, 0.79, 1.52, 0.9, 0.78, 1.042],
    [5.44, 3.72, 2.44, 0.74, 0.8, 1.43, 0.8, 0.79, 0.806],
    [5.9, 3.85, 2.29, 0.29, 0.8, 1.13, 0.9, 0.8, 0.463],
  ],
}

/** A smooth line through evenly spaced values. */
export function through(values: readonly number[]) {
  const last = values.length - 1
  const bend = values.map(() => 0)
  const carry = values.map(() => 0)
  for (let i = 1; i < last; i++) {
    const pivot = 4 - carry[i - 1]
    carry[i] = 1 / pivot
    bend[i] = (6 * (values[i + 1] - 2 * values[i] + values[i - 1]) - bend[i - 1]) / pivot
  }
  for (let i = last - 1; i > 0; i--) bend[i] -= carry[i] * bend[i + 1]
  return (part: number) => {
    const at = Math.min(1, Math.max(0, part)) * last
    const i = Math.min(last - 1, Math.floor(at))
    const b = at - i
    const a = 1 - b
    const bent = (a ** 3 - a) * bend[i] + (b ** 3 - b) * bend[i + 1]
    return a * values[i] + b * values[i + 1] + bent / 6
  }
}

/** The shape that comes next. */
export const after = (shape: Shape) => SHAPES[(SHAPES.indexOf(shape) + 1) % SHAPES.length]

/** The way from a shape to the next one. */
export function wayFrom(shape: Shape) {
  const [from, to] = [shape, after(shape)].map((end, i) => [
    ...ENDS[shape][i].map((third) => third * THIRD),
    ...ENDS[shape][i].map(() => OPEN),
    LYING[end],
  ])
  const lines = from.map((value, i) =>
    through([value, ...BETWEEN[shape].map((moment) => moment[i]), to[i]]),
  )
  /** How far along it is, and how far the joints are open of what they are to be. */
  return (along: number, open = 1) => {
    const values = lines.map((line) => line(along))
    const ring = closed({
      turns: values.slice(0, JOINTS),
      gaps: values.slice(JOINTS, 2 * JOINTS).map((gap) => gap * open),
    })
    return { ring, lying: values[2 * JOINTS] }
  }
}
