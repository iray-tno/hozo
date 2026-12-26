import assert from 'node:assert/strict'
import test from 'node:test'
import { solid } from '@hozo/example-three-common'
import { clash, inside, skinOf, throughout } from '@hozo/example-three-common/testing'
import { Matrix4, Vector3 } from 'three'
import { HOLE, keyFaces, PITCH, STEP, timberFaces } from './joint.ts'
import { keyOut, placeTimber, restOf } from './timeline.ts'

const TIMBER = timberFaces()
const KEY = keyFaces()
const RIGHT_END = skinOf(TIMBER, 0.07, ({ x }) => x > -1.8)
const LEFT_END = skinOf(TIMBER, 0.07, ({ x }) => x < 1.8 - PITCH)
const KEY_ALL = skinOf(KEY, 0.06)
/** Points in the part of the beam that has the joint in it. */
const THROUGHOUT = throughout(6000, new Vector3(-1.8, -0.5, -0.5), new Vector3(1.8, 0.5, 0.5))

const resting = { faces: TIMBER, skin: RIGHT_END, at: new Matrix4() }
const arriving = (time: number) => {
  const { x, y, z, roll } = placeTimber(time)
  const at = new Matrix4().makeTranslation(PITCH + x, y, z)
  return { faces: TIMBER, skin: LEFT_END, at: at.multiply(new Matrix4().makeRotationX(roll)) }
}
const key = (time: number) => ({
  faces: KEY,
  skin: KEY_ALL,
  at: new Matrix4().makeTranslation(0, 0, keyOut(time)),
})

test('a timber is a closed solid, and with one hole makes its own length of beam', () => {
  const geometry = solid(TIMBER, 0.02)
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
  assert.ok(Math.abs(volume + HOLE * STEP - PITCH) < 1e-5, `${volume}`)
  assert.throws(() => solid(TIMBER.slice(1), 0.02), /do not close/)
})

test('its two ends are the same, turned about the middle', () => {
  let filled = 0
  for (const point of THROUGHOUT) {
    const other = new Vector3(-PITCH - point.x, -point.y, point.z)
    assert.equal(inside(TIMBER, point), inside(TIMBER, other))
    if (inside(TIMBER, point)) filled += 1
  }
  assert.ok(Math.abs(filled / THROUGHOUT.length - 0.5) < 0.02, 'and half of the joint is its')
})

test('together they fill the beam, but for the hole that the key goes through', () => {
  let [holes, filled] = [0, 0]
  for (const point of THROUGHOUT) {
    const left = inside(TIMBER, point)
    const right = inside(TIMBER, point.clone().setX(point.x - PITCH))
    assert.ok(!(left && right), `both timbers have ${point.toArray()}`)
    const drop = point.y + 0.1 * point.x
    const hole = Math.abs(point.x) < HOLE / 2 && Math.abs(drop) < STEP / 2
    assert.equal(left || right, !hole, `${point.toArray()}`)
    if (!hole) continue
    holes += 1
    if (inside(KEY, point)) filled += 1
  }
  // Its taper leaves a tenth, and a hair of slack above and below.
  assert.ok(filled / holes > 0.8, `the key fills only ${filled / holes} of the hole`)
})

test('nothing passes through anything on the way in', () => {
  for (let time = 0; time <= 9.2; time += 0.04) {
    // The beam is still moving along at first, and the new timber with it.
    const [timber, wedge] = [arriving(time), key(time)]
    assert.ok(!clash(resting, timber), `the timbers are in each other at ${time.toFixed(2)}s`)
    assert.ok(!clash(resting, wedge), `the key is in the beam at ${time.toFixed(2)}s`)
    assert.ok(!clash(timber, wedge), `the key is in the new timber at ${time.toFixed(2)}s`)
  }
})

test('the key is what locks it: without it the timbers slide apart, with it nothing moves', () => {
  const nudge = 0.012
  const moves: Record<string, Matrix4> = {
    apart: new Matrix4().makeTranslation(nudge, 0, 0),
    together: new Matrix4().makeTranslation(-nudge, 0, 0),
    up: new Matrix4().makeTranslation(0, nudge, 0),
    down: new Matrix4().makeTranslation(0, -nudge, 0),
    forwards: new Matrix4().makeTranslation(0, 0, nudge),
    backwards: new Matrix4().makeTranslation(0, 0, -nudge),
    twisted: new Matrix4().makeRotationX(nudge * 2),
    'twisted back': new Matrix4().makeRotationX(-nudge * 2),
    bent: new Matrix4().makeRotationZ(nudge),
    'bent back': new Matrix4().makeRotationZ(-nudge),
    swung: new Matrix4().makeRotationY(nudge),
    'swung back': new Matrix4().makeRotationY(-nudge),
  }
  const locked = arriving(restOf('lock'))
  const wedge = key(restOf('lock'))
  const free = (withKey: boolean) =>
    Object.entries(moves)
      .filter(([, move]) => {
        const moved = { ...locked, at: move.clone().multiply(locked.at) }
        return !clash(resting, moved) && !(withKey && clash(wedge, moved))
      })
      .map(([name]) => name)
  assert.deepEqual(free(false), ['apart'])
  assert.deepEqual(free(true), [])
})
