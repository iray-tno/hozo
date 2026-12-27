import assert from 'node:assert/strict'
import test from 'node:test'
import { type Face, solid } from '@hozo/example-three-common'
import { type Body, clash, inside, skinOf, throughout } from '@hozo/example-three-common/testing'
import { Matrix4, Vector3 } from 'three'
import {
  DOWN,
  FOOT_PARTS,
  footFaces,
  HEAD,
  NECK,
  pillarFaces,
  RISE,
  SLANT,
  UP,
  WAIST,
} from './joint.ts'
import { OUT } from './timeline.ts'

const FOOT = footFaces()
const PILLAR = pillarFaces()
const near = ({ y }: Vector3) => y > -0.2 && y < RISE + 0.2
const FOOT_SKIN = skinOf(FOOT, 0.05, near)
const PILLAR_SKIN = skinOf(PILLAR, 0.05, near)
/** Points all around the joint. */
const AROUND = throughout(6000, new Vector3(-0.5, -0.1, -0.5), new Vector3(0.5, RISE + 0.1, 0.5))

const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z)
const pillar = (up = 0): Body => ({ faces: PILLAR, skin: PILLAR_SKIN, at: at(0, up, 0) })
const foot = (move: Matrix4): Body => ({ faces: FOOT, skin: FOOT_SKIN, at: move })

function volumeOf(faces: Face[]) {
  const geometry = solid(faces, 0.014)
  const position = geometry.getAttribute('position')
  const index = geometry.getIndex()?.array ?? []
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  let volume = 0
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(position, index[i])
    b.fromBufferAttribute(position, index[i + 1])
    c.fromBufferAttribute(position, index[i + 2])
    volume += a.dot(b.cross(c)) / 6
  }
  return volume
}

test('the pillar and its foot are closed solids, and one pillar together', () => {
  assert.ok(Math.abs(volumeOf(FOOT) + volumeOf(PILLAR) - UP - DOWN) < 1e-5)
  assert.throws(() => solid(FOOT.slice(1), 0.014), /do not close/)
  let ofFoot = 0
  for (const point of AROUND) {
    const [one, other] = [inside(FOOT, point), inside(PILLAR, point)]
    assert.ok(one !== other, `${point.toArray()} is in ${one ? 'both' : 'neither'}`)
    if (one) ofFoot += 1
  }
  assert.ok(ofFoot > AROUND.length / 4 && ofFoot < (AROUND.length * 3) / 4)
})

test('two of its faces show a dovetail, and the other two a peak', () => {
  const skin = 1e-4
  /** How wide the foot is on a face, at a height. */
  const wide = (height: number, z: number) => {
    const steps = 2000
    const across = Array.from({ length: steps }, (_, i) => (i + 0.5) / steps - 0.5)
    return across.filter((x) => inside(FOOT, new Vector3(x, height, z))).length / steps
  }
  for (const z of [0.5 - skin, skin - 0.5]) {
    assert.ok(Math.abs(wide(0.001, z) - NECK) < 0.002)
    assert.ok(Math.abs(wide(RISE - 0.001, z) - HEAD) < 0.002)
    assert.equal(wide(-0.001, z), 1)
    assert.equal(wide(RISE + 0.001, z), 0)
  }
  /** How high it comes up on a side, so far from the front. */
  const high = (x: number, z: number) => {
    let [low, top] = [-0.5, 1]
    for (let i = 0; i < 24; i++) {
      const middle = (low + top) / 2
      if (inside(FOOT, new Vector3(x, middle, z))) low = middle
      else top = middle
    }
    return low
  }
  for (const x of [0.5 - skin, skin - 0.5]) {
    for (let z = -0.49; z < 0.5; z += 0.07) {
      assert.ok(Math.abs(high(x, z) - RISE * (1 - 2 * Math.abs(z))) < 1e-4, `${x}, ${z}`)
    }
  }
})

test('the parts that the X-ray goes through are the foot, and none is counted twice', () => {
  for (const point of AROUND) {
    const parts = FOOT_PARTS.filter((halves) =>
      halves.every(({ facing, most }) => point.dot(new Vector3(...facing)) <= most),
    )
    assert.equal(parts.length, inside(FOOT, point) ? 1 : 0, `${point.toArray()}`)
  }
})

test('the foot goes out on the slant, and no other way', () => {
  const slant = new Vector3(...SLANT).normalize()
  assert.ok(!clash(pillar(), foot(at(0, 0, 0))), 'they are in each other when it is shut')
  const free = throughout(600, new Vector3(-1, -1, -1), new Vector3(1, 1, 1))
    .map((way) => way.normalize())
    .concat(slant)
    .filter((way) => !clash(pillar(), foot(at(...way.multiplyScalar(0.02).toArray()))))
  assert.ok(free.length > 0, 'it does not come out at all')
  for (const way of free) {
    assert.ok(way.normalize().dot(slant) > 0.998, `it also goes out towards ${way.toArray()}`)
  }
  for (const angle of [0.02, -0.02]) {
    for (const turn of ['makeRotationX', 'makeRotationY', 'makeRotationZ'] as const) {
      const turned = at(0, RISE / 2, 0)
        .multiply(new Matrix4()[turn](angle))
        .multiply(at(0, -RISE / 2, 0))
      assert.ok(clash(pillar(), foot(turned)), `${turn} ${angle} is free`)
    }
  }
})

test('it comes all the way out, and nothing passes through anything', () => {
  for (let out = 0; out <= OUT; out += 0.02) {
    assert.ok(!clash(pillar(2 * RISE * out), foot(at(0, 0, out))), `in each other at ${out}`)
  }
  // Then nothing of it is under the pillar any more.
  assert.ok(OUT > 1)
  assert.ok(WAIST < 1, 'the tongue is wider than the pillar')
})

test('on the ground it is the weight of the pillar that keeps it in', () => {
  const nudge = 0.03
  // It cannot come forward under a pillar that stays down, or does not go up enough.
  for (const part of [0, 0.5, 0.9]) {
    assert.ok(clash(pillar(2 * RISE * nudge * part), foot(at(0, 0, nudge))), `with ${part}`)
  }
  // The pillar cannot go up by itself either, and the foot goes no other way for it.
  for (const [x, z] of [
    [0, 0],
    [nudge, 0],
    [-nudge, 0],
    [0, -nudge],
  ]) {
    assert.ok(clash(pillar(2 * RISE * nudge), foot(at(x, 0, z))), `free towards ${x}, ${z}`)
  }
})
