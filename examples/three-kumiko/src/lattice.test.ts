import assert from 'node:assert/strict'
import test from 'node:test'
import {
  type Cell,
  createLattice,
  KUMIKO_PATTERNS,
  type KumikoPattern,
  LEAVES_PER_CELL,
  leafIn,
  TO_CORNER,
  TO_SIDE,
} from './lattice.ts'

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
const key = (x: number, y: number) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`

/** Both ends of a leaf, on the panel. */
function endsOf(cell: Cell, pattern: KumikoPattern, index: number) {
  const { angle, offset, start, end } = leafIn(cell, pattern, index)
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  return [start, end].map((t) => ({
    x: cell.x + c * t - s * offset,
    y: cell.y + s * t + c * offset,
  }))
}

/** How many leaves of a pattern end at each point they end at. */
function meetings(cells: readonly Cell[], pattern: KumikoPattern) {
  const count = new Map<string, number>()
  for (const cell of cells) {
    for (let k = 0; k < LEAVES_PER_CELL; k++) {
      const [, { x, y }] = endsOf(cell, pattern, k)
      count.set(key(x, y), (count.get(key(x, y)) ?? 0) + 1)
    }
  }
  return count
}

test('a long hexagon is whole triangles, with a strip along every side of each', () => {
  for (const [long, short] of [
    [1, 1],
    [4, 4],
    [10, 3],
  ]) {
    const { cells, strips, sides } = createLattice(long, short)
    assert.equal(cells.length, 4 * long * short + 2 * short * short)
    assert.equal(new Set(cells.map(({ x, y }) => key(x, y))).size, cells.length)
    // Two triangles share each side but those on the outline. The strips are
    // as long as all of them together, so none is missing and none sticks out.
    const outline = 2 * long + 4 * short
    const length = strips.reduce((sum, strip) => sum + strip.length, 0)
    assert.ok(near(length, (3 * cells.length + outline) / 2), `${long}x${short}: ${length}`)
    assert.deepEqual(
      sides.map((side) => Math.round(side.length)),
      [long, short, short, long, short, short],
    )
  }
})

test('every leaf lies inside its own triangle, whatever the pattern', () => {
  const { cells } = createLattice(3, 2)
  for (const pattern of KUMIKO_PATTERNS) {
    for (const cell of cells) {
      for (let k = 0; k < LEAVES_PER_CELL; k++) {
        for (const { x, y } of endsOf(cell, pattern, k)) {
          for (let side = 0; side < 3; side++) {
            const out = cell.corner + Math.PI / 3 + (side * 2 * Math.PI) / 3
            const reach = (x - cell.x) * Math.cos(out) + (y - cell.y) * Math.sin(out)
            assert.ok(reach < TO_SIDE + 1e-9, `${pattern} leaf ${k} is ${reach} out`)
          }
        }
      }
    }
  }
})

test('hemp leaves meet six at a corner, and tortoiseshell leaves two at a side', () => {
  const { cells, sides } = createLattice(3, 2)
  const outline = sides.reduce((sum, side) => sum + Math.round(side.length), 0)
  const corners = [...meetings(cells, 'asanoha').values()]
  // Euler's formula, less the corners on the outline.
  assert.equal(corners.filter((count) => count === 6).length, 1 + (cells.length - outline) / 2)
  assert.equal(Math.max(...corners), 6)
  const middles = [...meetings(cells, 'kikko').values()]
  assert.equal(middles.filter((count) => count === 1).length, outline)
  assert.equal(middles.filter((count) => count === 2).length, (3 * cells.length - outline) / 2)
  assert.equal(Math.max(...middles), 2)
})

test('sesame pieces run along the strips and close a triangle between them', () => {
  const [cell] = createLattice(1, 1).cells
  const pieces = Array.from({ length: LEAVES_PER_CELL }, (_, k) => endsOf(cell, 'goma', k))
  const across = (a: { x: number; y: number }, b: typeof a, p: typeof a) =>
    Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
  pieces.forEach(([a, b], k) => {
    assert.ok(near(Math.hypot(b.x - a.x, b.y - a.y), TO_CORNER), 'as long as a hemp leaf')
    const sixths = Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 3)
    assert.ok(near(sixths, Math.round(sixths)), 'along one of the three families')
    const [c, d] = pieces[(k + 1) % LEAVES_PER_CELL]
    assert.notEqual(across(a, b, c), across(a, b, d), 'crosses the next piece')
    assert.notEqual(across(c, d, a), across(c, d, b), 'and is crossed by it')
  })
})
