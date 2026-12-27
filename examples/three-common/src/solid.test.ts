import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Vector3 } from 'three'
import { type Face, type Point, solid } from './solid.ts'
import { clash, inside, skinOf, throughout } from './testing.ts'

/** A box with a step in it, so that it has an edge that goes in as well as those that go out. */
const STEP: Point[] = [
  [0, 0, 0],
  [2, 0, 0],
  [2, 1, 0],
  [1, 1, 0],
  [1, 2, 0],
  [0, 2, 0],
]
const FACES: Face[] = [
  { points: [...STEP].reverse(), cut: false },
  { points: STEP.map(([x, y]): Point => [x, y, 1]), cut: false },
  ...STEP.map(([x, y], i): Face => {
    const [toX, toY] = STEP[(i + 1) % STEP.length]
    return {
      points: [
        [x, y, 0],
        [toX, toY, 0],
        [toX, toY, 1],
        [x, y, 1],
      ],
      cut: i === 2 || i === 3,
    }
  }),
]

test('a solid has the volume of its faces, whatever its edges are eased by', () => {
  for (const bevel of [0.01, 0.1]) {
    const geometry = solid(FACES, bevel)
    const position = geometry.getAttribute('position')
    const index = geometry.getIndex()?.array ?? []
    let volume = 0
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
    for (let i = 0; i < index.length; i += 3) {
      a.fromBufferAttribute(position, index[i])
      b.fromBufferAttribute(position, index[i + 1])
      c.fromBufferAttribute(position, index[i + 2])
      volume += a.dot(b.cross(c)) / 6
    }
    assert.ok(Math.abs(volume - 3) < 1e-5, `${volume}`)
  }
})

test('it says when its faces leave a gap', () => {
  assert.throws(() => solid(FACES.slice(1), 0.01), /do not close/)
})

test('what was cut is a group of its own, and its edges say so', () => {
  const geometry = solid(FACES, 0.05)
  assert.deepEqual(
    geometry.groups.map(({ materialIndex }) => materialIndex),
    [0, 1],
  )
  const position = geometry.getAttribute('position')
  const edge = geometry.getAttribute('edge')
  const index = geometry.getIndex()?.array ?? []
  const [, { start, count }] = geometry.groups
  for (let i = start; i < start + count; i++) {
    const [x, y] = [position.getX(index[i]), position.getY(index[i])]
    assert.ok(x > 1 - 1e-6 && y > 1 - 1e-6, `${x}, ${y} is not in the step`)
    assert.ok(edge.getX(index[i]) >= 0)
  }
  const seen = new Set(Array.from({ length: edge.count }, (_, i) => edge.getX(i)))
  assert.deepEqual([...seen].sort(), [-1, 0, 1])
})

test('the shading turns over an edge that goes out, and not into one that goes in', () => {
  const geometry = solid(FACES, 0.05)
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const at = (x: number, y: number) =>
    Array.from({ length: position.count }, (_, i) => i)
      .filter((i) => Math.hypot(position.getX(i) - x, position.getY(i) - y) < 1e-6)
      .map((i) => new Vector3().fromBufferAttribute(normal, i))
      .filter(({ z }) => Math.abs(z) < 1e-6)
  assert.ok(at(2, 0).some(({ x, y }) => x > 0.7 && y < -0.7))
  assert.ok(at(1, 1).every(({ x, y }) => x * y < 1e-6))
})

test('the helpers for the tests tell what is in a solid and what is not', () => {
  for (const point of throughout(500, new Vector3(-0.5, -0.5, -0.5), new Vector3(2.5, 2.5, 1.5))) {
    const { x, y, z } = point
    const within = z > 0 && z < 1 && x > 0 && y > 0 && Math.max(x, y) < 2 && Math.min(x, y) < 1
    assert.equal(inside(FACES, point), within, `${point.toArray()}`)
  }
  const skin = skinOf(FACES, 0.2)
  assert.ok(skin.length > 300 && skin.every((point) => inside(FACES, point)))
  const at = (x: number, y: number) => ({
    faces: FACES,
    skin,
    at: new Matrix4().makeTranslation(x, y, 0),
  })
  assert.ok(clash(at(0, 0), at(0.9, 0.9)))
  assert.ok(!clash(at(0, 0), at(1, 1)), 'one stands in the step of the other')
})
