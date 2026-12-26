import type { Face, Point } from '@hozo/example-three-common'

// The splice in one of the pillars at Osaka Castle's main gate. Lengths are in widths
// of the pillar, which is square. It stands along `y`, and its front is towards `z`.
//
// The foot goes up into the old pillar with a tongue. From the front and from behind
// that is a dovetail, and from both sides the shoulders make a peak. Every face that
// could hold the foot runs along one slant, up and to the back, and that is the way in.

/** How high the peak is, and with it the tongue. */
export const RISE = 0.257
/** The dovetail on the front and on the back, where it is narrow and where it is wide. */
export const NECK = 0.35
export const HEAD = 0.47
/** How wide the tongue is behind the peak, which follows from the slant. */
export const WAIST = 2 * HEAD - NECK

/** How far the pillar goes on above the joint, and the foot below it. */
export const UP = 5
export const DOWN = 0.8

/** The way out for the foot, for each width of the pillar that it comes forward. */
export const SLANT: Point = [0, -2 * RISE, 1]

const HALF = 0.5
const across = ([x, y, z]: Point): Point => [-x, y, z]

/** The right half of what the two of them have in common, seen as faces of the foot. */
const SHARED: Point[][] = [
  // The shoulder in front of the peak, and the one behind it.
  [
    [NECK / 2, 0, HALF],
    [HALF, 0, HALF],
    [HALF, RISE, 0],
    [WAIST / 2, RISE, 0],
    [NECK / 2, RISE, 0],
  ],
  [
    [WAIST / 2, RISE, 0],
    [HALF, RISE, 0],
    [HALF, 0, -HALF],
    [NECK / 2, 0, -HALF],
  ],
  // The side of the tongue, front and back.
  [
    [NECK / 2, 0, HALF],
    [NECK / 2, RISE, 0],
    [HEAD / 2, RISE, HALF],
  ],
  [
    [WAIST / 2, RISE, 0],
    [NECK / 2, 0, -HALF],
    [HEAD / 2, RISE, -HALF],
  ],
]

/** The top of the tongue, all the way round. */
const TOP: Point[] = [
  [HEAD / 2, RISE, HALF],
  [NECK / 2, RISE, 0],
  [WAIST / 2, RISE, 0],
  [HEAD / 2, RISE, -HALF],
  [-HEAD / 2, RISE, -HALF],
  [-WAIST / 2, RISE, 0],
  [-NECK / 2, RISE, 0],
  [-HEAD / 2, RISE, HALF],
]

const JOINT: Point[][] = [...SHARED, ...SHARED.map((points) => points.map(across).reverse()), TOP]

/** The outline of the joint on the front, from left to right; behind it is the same. */
const DOVETAIL: Point[] = [
  [-HALF, 0, HALF],
  [-NECK / 2, 0, HALF],
  [-HEAD / 2, RISE, HALF],
  [HEAD / 2, RISE, HALF],
  [NECK / 2, 0, HALF],
  [HALF, 0, HALF],
]
/** And on the right, from the front to the back. */
const PEAK: Point[] = [
  [HALF, 0, HALF],
  [HALF, RISE, 0],
  [HALF, 0, -HALF],
]
/** Half way round the pillar. */
const behind = ([x, y, z]: Point): Point => [-x, y, -z]

/** The four sides of a timber that ends in the joint at one end and is cut off square at the other. */
function sidesTo(end: number): Face[] {
  const outlines = [DOVETAIL, PEAK, DOVETAIL.map(behind), PEAK.map(behind)]
  return outlines.map((outline) => {
    const [first, last] = [outline[0], outline[outline.length - 1]]
    const points = [...outline, [last[0], end, last[2]], [first[0], end, first[2]]] as Point[]
    return { points: end > 0 ? points : points.reverse(), cut: false }
  })
}

const square = (y: number): Point[] => [
  [-HALF, y, HALF],
  [HALF, y, HALF],
  [HALF, y, -HALF],
  [-HALF, y, -HALF],
]

/** The new foot, with the peak and the tongue. */
export function footFaces(): Face[] {
  return [
    ...JOINT.map((points) => ({ points, cut: true })),
    ...sidesTo(-DOWN),
    { points: square(-DOWN).reverse(), cut: false },
  ]
}

/** The old pillar, with room for them. */
export function pillarFaces(): Face[] {
  return [
    ...JOINT.map((points) => ({ points: [...points].reverse(), cut: true })),
    ...sidesTo(UP),
    { points: square(UP), cut: false },
  ]
}

/** Everything on one side of a plane: what of `facing` there is in a point is no more than `most`. */
export interface Half {
  facing: Point
  most: number
}

const halves = (...sides: [facing: Point, most: number][]): Half[] =>
  sides.map(([facing, most]) => ({ facing, most }))
/** The same towards the other side of the pillar. */
const either = ([x, y, z]: Point, most: number): [Point, number][] => [
  [[x, y, z], most],
  [[-x, y, z], most],
]

/** How much wider the tongue is for every bit that it is higher up. */
const LEAN = (HEAD - NECK) / 2 / RISE

/**
 * The foot once more, as three solids without a hollow: what is under the shoulders, and
 * the tongue in front of the peak and behind it. A ray goes into each of them once at
 * most, which is what makes it quick to say how much of its way is wood.
 */
export const FOOT_PARTS: readonly Half[][] = [
  halves(
    ...either([1, 0, 0], HALF),
    [[0, 0, 1], HALF],
    [[0, 0, -1], HALF],
    [[0, -1, 0], DOWN],
    [[0, 1, 2 * RISE], RISE],
    [[0, 1, -2 * RISE], RISE],
  ),
  halves(
    [[0, 0, 1], HALF],
    [[0, 0, -1], 0],
    [[0, 1, 0], RISE],
    [[0, -1, -2 * RISE], -RISE],
    ...either([1, -LEAN, -2 * RISE * LEAN], NECK / 2 - RISE * LEAN),
  ),
  halves(
    [[0, 0, -1], HALF],
    [[0, 0, 1], 0],
    [[0, 1, 0], RISE],
    [[0, -1, 2 * RISE], -RISE],
    ...either([1, -LEAN, -2 * RISE * LEAN], NECK / 2 + RISE * LEAN),
  ),
]
