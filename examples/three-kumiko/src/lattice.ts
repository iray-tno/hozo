// The lattice as plain numbers: no Three.js, so its geometry can be checked
// without a renderer. The side of one triangle of the base lattice is the unit.

/** Height of a triangle, which is also the distance between two parallel strips. */
export const ROW = Math.sqrt(3) / 2
/** From the centre of a triangle to one of its corners. */
export const TO_CORNER = 1 / Math.sqrt(3)
/** From the centre of a triangle to the middle of one of its sides. */
export const TO_SIDE = TO_CORNER / 2

export const LEAVES_PER_CELL = 3
const SIXTH_TURN = Math.PI / 3
const THIRD_TURN = SIXTH_TURN * 2

/** One triangle of the base lattice. Three leaves sit in it. */
export interface Cell {
  x: number
  y: number
  /** The direction of the corner its first leaf belongs to. */
  corner: number
}

/** A straight piece lying in the plane of the lattice, by its middle. */
export interface Strip {
  x: number
  y: number
  angle: number
  length: number
}

/** A leaf by its line past the middle of its cell, so that turning it is one number. */
export interface Leaf {
  angle: number
  /** How far to the left of the middle the line passes. */
  offset: number
  /** Where the leaf starts and ends along the line, from its nearest point to the middle. */
  start: number
  end: number
}

export interface Lattice {
  cells: readonly Cell[]
  /** The three crossing families of the base lattice (地組, jigumi). */
  strips: readonly (Strip & { family: number })[]
  /** The outline, anticlockwise from the bottom: what the frame follows. */
  sides: readonly Strip[]
}

/**
 * The triangles and strips inside a long hexagon: `long` triangles along its
 * top and bottom, `short` along each of its four slanted sides. Every side runs
 * along a strip, so the outline cuts no triangle.
 */
export function createLattice(long: number, short: number): Lattice {
  const half = long / 2
  const height = short * ROW
  const corners = [
    [-half, -height],
    [half, -height],
    [half + short / 2, 0],
    [half, height],
    [-half, height],
    [-half - short / 2, 0],
  ]
  const sides = corners.map(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length]
    return {
      x: (ax + bx) / 2,
      y: (ay + by) / 2,
      angle: Math.atan2(by - ay, bx - ax),
      length: Math.hypot(bx - ax, by - ay),
    }
  })
  /** How far a point is inside one side of the outline. */
  const within = (side: Strip, x: number, y: number) =>
    (y - side.y) * Math.cos(side.angle) - (x - side.x) * Math.sin(side.angle)

  const cells: Cell[] = []
  for (let row = 0; row < 2 * short; row++) {
    const bottom = row * ROW - height
    for (let column = -2 * short; column < long + short; column++) {
      const left = column + row / 2 - half
      cells.push(
        { x: left + 0.5, y: bottom + TO_SIDE, corner: Math.PI / 2 },
        { x: left + 1, y: bottom + TO_CORNER, corner: -Math.PI / 2 },
      )
    }
  }

  const families = [
    { angle: 0, rows: 2 * short },
    { angle: SIXTH_TURN, rows: long + short },
    { angle: THIRD_TURN, rows: long + short },
  ]
  const strips = families.flatMap(({ angle, rows }, family) =>
    Array.from({ length: rows + 1 }, (_, row) => {
      const offset = (row - rows / 2) * ROW
      const x = -Math.sin(angle) * offset
      const y = Math.cos(angle) * offset
      // Cut the strip's line where it leaves the outline at either end.
      let from = -Infinity
      let to = Infinity
      for (const side of sides) {
        const inward = Math.sin(angle - side.angle)
        if (Math.abs(inward) < 1e-9) continue
        const crossing = -within(side, x, y) / inward
        if (inward > 0) from = Math.max(from, crossing)
        else to = Math.min(to, crossing)
      }
      const middle = (from + to) / 2
      return {
        x: x + Math.cos(angle) * middle,
        y: y + Math.sin(angle) * middle,
        angle,
        length: to - from,
        family,
      }
    }),
  )
  return {
    cells: cells.filter((cell) => sides.every((side) => within(side, cell.x, cell.y) > 0)),
    strips,
    sides,
  }
}

/** The patterns, in the order the animation goes round them. */
export const KUMIKO_PATTERNS = ['asanoha', 'goma', 'kikko'] as const
export type KumikoPattern = (typeof KUMIKO_PATTERNS)[number]

/**
 * Where the leaf numbered `index` lies in a cell.
 *
 * - `asanoha`, a hemp leaf: from the middle of the triangle to each corner.
 * - `goma`, sesame: three pieces as long as a hemp leaf's, each parallel to a
 *   side and crossing the other two, so they close a small triangle.
 * - `kikko`, a tortoiseshell: from the middle to each side, where it meets the
 *   next triangle's leaf. Together they draw a hexagon round every corner.
 */
export function leafIn(cell: Cell, pattern: KumikoPattern, index: number): Leaf {
  const corner = cell.corner + index * THIRD_TURN
  if (pattern === 'asanoha') return { angle: corner, offset: 0, start: 0, end: TO_CORNER }
  if (pattern === 'kikko') return { angle: corner + SIXTH_TURN, offset: 0, start: 0, end: TO_SIDE }
  // Half a side short of the corner, a line across the triangle is exactly as
  // long as a hemp leaf's.
  const reach = TO_CORNER / 2
  return { angle: corner + Math.PI / 2, offset: 0.5 - TO_CORNER, start: -reach, end: reach }
}
