import type { Face, Point } from '@hozo/example-three-common'

// The shape of a timber with the same joint at both ends. Lengths are in widths of
// the timber, which is square and lies along `x`.
//
// Each joint fills a cube, and half of that is one timber's. A line through two
// opposite corners of the cube is its axis: between two planes across it, the cube is
// cut into six wedges around the axis, and every other one belongs to the other
// timber. Turned by a third about the axis, the wedges are where they were, but the
// timber they belong to goes off in another direction.

/** From the middle of the joint at one end of a timber to that of the one at the other. */
export const LENGTH = 2.1
const HALF = 0.5

/** Where all the wedges would meet they have no thickness at all, so a thin hole is cut there. */
export const BORE = 0.028

/** A sixth of the way out along the axis is where each of the two planes crosses it. */
const LOW = -1 / 6
const HIGH = 1 / 6

/** A third about the axis. */
const third = ([x, y, z]: Point): Point => [z, x, y]
const twice = (point: Point) => third(third(point))

/**
 * One wedge of this timber, the one that points along `x`. Its two sides go out from
 * the axis, one towards `-y` and one towards `-z`.
 */
const WEDGE = {
  /** Along each side: at the axis and at the surface, low; then an edge of the cube; then high. */
  toY: {
    foot: [LOW + BORE, LOW - BORE, LOW],
    low: [HIGH, -HALF, LOW],
    edge: [HALF, -HALF, 0],
    high: [HALF, LOW, HIGH],
    head: [HIGH + BORE, HIGH - BORE, HIGH],
  },
  toZ: {
    foot: [LOW + BORE, LOW, LOW - BORE],
    low: [HIGH, LOW, -HALF],
    edge: [HALF, 0, -HALF],
    high: [HALF, HIGH, LOW],
    head: [HIGH + BORE, HIGH, HIGH - BORE],
  },
} as const satisfies Record<string, Record<string, Point>>
const { toY, toZ } = WEDGE

function wedge(turned: (point: Point) => Point): Face[] {
  return [
    [toY.head, toY.high, toZ.high, toZ.head],
    [toY.foot, toY.low, toY.edge, toY.high, toY.head],
    [toZ.head, toZ.high, toZ.edge, toZ.low, toZ.foot],
    [toZ.head, toZ.foot, toY.foot, toY.head],
  ].map((points) => ({ points: points.map(turned), cut: true }))
}

/** A joint around the origin, at the end of a timber that comes from `-x`. */
function endFaces(): Face[] {
  const same = (point: Point) => point
  const nose: Point = [HALF, -HALF, -HALF]
  const back: Point = [-HALF, HALF, HALF]
  return [
    ...[same, third, twice].flatMap(wedge),
    // The floor between the wedges, all around the axis.
    {
      points: [same, third, twice].flatMap((turned) =>
        [toY.low, toY.foot, toZ.foot, toZ.low].map(turned),
      ),
      cut: true,
    },
    // The end of the timber, and what the other one's end comes up against.
    { points: [nose, toZ.edge, toZ.high, toY.high, toY.edge], cut: true },
    {
      points: [third(toZ.low), third(toZ.edge), back, twice(toY.edge), twice(toY.low)],
      cut: true,
    },
  ]
}

/** The outline of the end on each of the four long sides, from one edge of the timber to the next. */
const OUTLINES: Point[][] = [
  [[HALF, -HALF, -HALF], toZ.edge, toZ.low, third(toY.low), third(toY.edge)],
  [third(toY.edge), third(toY.high), third(toZ.high), third(toZ.edge), [-HALF, HALF, HALF]],
  [[-HALF, HALF, HALF], twice(toY.edge), twice(toY.high), twice(toZ.high), twice(toZ.edge)],
  [twice(toZ.edge), twice(toZ.low), toY.low, toY.edge, [HALF, -HALF, -HALF]],
]

const away = ([x, y, z]: Point): Point => [x + LENGTH / 2, y, z]
/** What is seen from one end of a timber is seen in a mirror from the other. */
const mirrored = ([x, y, z]: Point): Point => [-x, y, z]

export function timberFaces(): Face[] {
  const end = endFaces().map(({ points, cut }) => ({ points: points.map(away), cut }))
  return [
    ...end,
    ...end.map(({ points, cut }) => ({ points: points.map(mirrored).reverse(), cut })),
    ...OUTLINES.map((outline) => {
      const far = outline.map(away)
      return { points: [...far.map(mirrored), ...far.reverse()], cut: false }
    }),
  ]
}
