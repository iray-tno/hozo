import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Matrix4, Vector3 } from 'three'
import { type Face, HOLE, keyFaces, PITCH, STEP, timberFaces } from './joint.ts'
import { solid } from './solid.ts'
import { keyOut, placeTimber, restOf } from './timeline.ts'

const TIMBER = timberFaces()
const KEY = keyFaces()
const SKIN = 1e-4

interface Flat {
  box: Box3
  sides: { corners: Vector3[]; normal: Vector3 }[]
}
const flats = new Map<readonly Face[], Flat>()
function flat(faces: readonly Face[]) {
  const known = flats.get(faces)
  if (known) return known
  const sides = faces.map(({ points }) => {
    const corners = points.map((point) => new Vector3(...point))
    const normal = new Vector3()
    corners.forEach((corner, i) => {
      normal.add(new Vector3().crossVectors(corner, corners[(i + 1) % corners.length]))
    })
    return { corners, normal: normal.normalize() }
  })
  const box = new Box3().setFromPoints(sides.flatMap(({ corners }) => corners))
  flats.set(faces, { box, sides })
  return { box, sides }
}

/** Whether a point is in a solid: a line from it leaves through its faces an odd number of times. */
const AWAY = new Vector3(0.137, 0.861, 0.489).normalize()
function inside(faces: readonly Face[], point: Vector3) {
  const { box, sides } = flat(faces)
  if (!box.containsPoint(point)) return false
  let crossings = 0
  for (const { corners, normal } of sides) {
    const distance = corners[0].clone().sub(point).dot(normal) / AWAY.dot(normal)
    if (distance <= 0) continue
    const at = point.clone().addScaledVector(AWAY, distance)
    // The same question again in the plane of the face.
    const [u, v] = (
      [
        ['y', 'z'],
        ['z', 'x'],
        ['x', 'y'],
      ] as const
    )[
      [normal.x, normal.y, normal.z].map(Math.abs).reduce((m, n, i, all) => (n > all[m] ? i : m), 0)
    ]
    let within = false
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length]
      if (a[v] > at[v] === b[v] > at[v]) return
      if (at[u] < a[u] + ((at[v] - a[v]) / (b[v] - a[v])) * (b[u] - a[u])) within = !within
    })
    if (within) crossings += 1
  }
  return crossings % 2 === 1
}

/** Points all over a solid's faces, a hair inside them. */
function samples(faces: readonly Face[], spacing: number, keep: (point: Vector3) => boolean) {
  const found: Vector3[] = []
  for (const { corners, normal } of flat(faces).sides) {
    const across = corners[1].clone().sub(corners[0]).normalize()
    const up = new Vector3().crossVectors(normal, across)
    const reach = (axis: Vector3) => {
      const all = corners.map((corner) => corner.dot(axis))
      const [least, most] = [Math.min(...all), Math.max(...all)]
      const count = Math.max(2, Math.ceil((most - least) / spacing))
      return Array.from({ length: count }, (_, i) => least + ((i + 0.5) / count) * (most - least))
    }
    const depth = corners[0].dot(normal) - SKIN
    for (const a of reach(across)) {
      for (const b of reach(up)) {
        const point = new Vector3()
          .addScaledVector(across, a)
          .addScaledVector(up, b)
          .addScaledVector(normal, depth)
        if (keep(point) && inside(faces, point)) found.push(point)
      }
    }
  }
  return found
}

/** Points spread evenly through the part of the beam that has the joint in it. */
const THROUGHOUT = Array.from({ length: 6000 }, (_, i) => {
  const part = (step: number) => ((i + 0.5) * step) % 1
  return new Vector3(
    part(Math.SQRT2) * 3.6 - 1.8,
    part(Math.sqrt(3)) - 0.5,
    part(Math.sqrt(5)) - 0.5,
  )
})

const RIGHT_END = samples(TIMBER, 0.07, ({ x }) => x > -1.8)
const LEFT_END = samples(TIMBER, 0.07, ({ x }) => x < 1.8 - PITCH)
const KEY_ALL = samples(KEY, 0.06, () => true)

/** Whether two solids, each where its matrix puts it, are in each other. */
function clash(
  a: { faces: readonly Face[]; skin: Vector3[]; at: Matrix4 },
  b: { faces: readonly Face[]; skin: Vector3[]; at: Matrix4 },
) {
  const intoB = b.at.clone().invert().multiply(a.at)
  const intoA = a.at.clone().invert().multiply(b.at)
  const point = new Vector3()
  return (
    a.skin.some((p) => inside(b.faces, point.copy(p).applyMatrix4(intoB))) ||
    b.skin.some((p) => inside(a.faces, point.copy(p).applyMatrix4(intoA)))
  )
}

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
  for (let time = 0; time <= 9; time += 0.04) {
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
  const locked = arriving(restOf('locked'))
  const wedge = key(restOf('locked'))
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
