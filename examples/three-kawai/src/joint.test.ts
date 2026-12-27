import assert from 'node:assert/strict'
import test from 'node:test'
import { solid } from '@hozo/example-three-common'
import { clash, inside, skinOf, throughout } from '@hozo/example-three-common/testing'
import { Matrix4, Quaternion, Vector3 } from 'three'
import { BORE, LENGTH, timberFaces } from './joint.ts'
import { DIAGONAL, follow, type Pose, THIRD } from './ring.ts'

const TIMBER = timberFaces()
const END = skinOf(TIMBER, 0.05, ({ x }) => x > 0.2)
const START = skinOf(TIMBER, 0.05, ({ x }) => x < -0.2)

const HERE: Pose = { position: new Vector3(), quaternion: new Quaternion() }
const matrixOf = ({ position, quaternion }: Pose) =>
  new Matrix4().compose(position, quaternion, new Vector3(1, 1, 1))
/** Whether the timber after this one is in it, when the joint is turned and open so far. */
function meets(turn: number, gap: number, off = new Vector3()) {
  const { pose } = follow(HERE, turn, gap)
  return clash(
    { faces: TIMBER, skin: END, at: new Matrix4() },
    { faces: TIMBER, skin: START, at: matrixOf(pose).premultiply(new Matrix4().setPosition(off)) },
  )
}

test('a timber is one closed solid, with half of each joint missing', () => {
  assert.doesNotThrow(() => solid(TIMBER, 0.02))
  // A cube at each end, of which the timber has half, and all that is between them.
  const box = new Vector3(LENGTH / 2 + 0.5, 0.5, 0.5)
  const points = throughout(20000, box.clone().negate(), box)
  const part = points.filter((point) => inside(TIMBER, point)).length / points.length
  assert.ok(Math.abs(part * (LENGTH + 1) - (LENGTH - 3 * BORE ** 2)) < 0.03, `${part}`)
})

test('both ends are the same', () => {
  const over = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 1).normalize(), Math.PI)
  const box = new Vector3(LENGTH / 2 + 0.5, 0.5, 0.5)
  for (const point of throughout(4000, box.clone().negate(), box)) {
    assert.equal(inside(TIMBER, point), inside(TIMBER, point.clone().applyQuaternion(over)))
  }
})

test('two of them fill the joint, straight on and around the corner two ways', () => {
  const middle = new Vector3(LENGTH / 2, 0, 0)
  const half = new Vector3(0.5, 0.5, 0.5)
  const points = throughout(6000, middle.clone().sub(half), middle.clone().add(half))
  const along = [0, 1, 2].map((third) => {
    const { pose } = follow(HERE, third * THIRD, 0)
    const back = matrixOf(pose).invert()
    for (const point of points) {
      const [one, other] = [inside(TIMBER, point), inside(TIMBER, point.clone().applyMatrix4(back))]
      assert.ok(!(one && other), `${point.toArray()} is in both`)
      // Only the thin hole along the diagonal is in neither.
      const at = point.clone().sub(middle)
      const out = at.clone().projectOnPlane(DIAGONAL).length()
      if (!one && !other) assert.ok(out < BORE * 1.7, `${point.toArray()} is in neither`)
    }
    assert.ok(!meets(third * THIRD, 0), 'they touch, and are not in each other')
    const on = new Vector3(1, 0, 0).applyQuaternion(pose.quaternion)
    return on.toArray().map((value) => Math.round(value) + 0)
  })
  assert.deepEqual(along, [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ])
})

test('a joint comes apart along the diagonal, and no other way', () => {
  for (const third of [0, 1, 2]) {
    assert.ok(!meets(third * THIRD, 0.03))
    for (const point of throughout(120, new Vector3(-1, -1, -1), new Vector3(1, 1, 1))) {
      const way = point.normalize()
      if (way.angleTo(DIAGONAL) < 0.12) continue
      assert.ok(meets(third * THIRD, 0, way.multiplyScalar(0.03)), `${way.toArray()}`)
    }
  }
})

test('it turns once it is out, and not before', () => {
  assert.ok(meets(0.1, 0.5))
  for (let turn = 0; turn < THIRD; turn += 0.1) {
    assert.ok(!meets(turn, 0.6), `${turn}`)
    if (turn > 0.05 && turn < THIRD - 0.05) assert.ok(meets(turn, 0.1), `${turn}`)
  }
})
