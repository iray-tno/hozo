import assert from 'node:assert/strict'
import test from 'node:test'
import { type Body, clash, skinOf } from '@hozo/example-three-common/testing'
import { Matrix4, Quaternion, Vector3 } from 'three'
import { boxOf, standingFrom } from './floor.ts'
import { LENGTH, timberFaces } from './joint.ts'
import {
  closed,
  DIAGONAL,
  follow,
  JOINTS,
  type Pose,
  posesOf,
  strayOf,
  THIRD,
  TIMBERS,
} from './ring.ts'
import { momentAt, ROUND } from './timeline.ts'
import { after, SHAPES, type Shape, wayFrom } from './ways.ts'

const TIMBER = timberFaces()
const SKIN = skinOf(TIMBER, 0.11)
const ONE = new Vector3(1, 1, 1)
const bodies = (poses: readonly Pose[]): Body[] =>
  poses.map(({ position, quaternion }) => ({
    faces: TIMBER,
    skin: SKIN,
    at: new Matrix4().compose(position, quaternion, ONE),
  }))

/** Every so often on the way from each shape to the next one, as the timeline has it. */
const MOMENTS = Array.from({ length: 160 }, (_, i) => momentAt(((i + 0.5) / 160) * ROUND))

/** What a joint does, seen from the two timbers it joins. */
function jointOf(one: Pose, other: Pose) {
  const { middle } = follow(one, 0, 0)
  const back = one.quaternion.clone().invert()
  const turned = back
    .clone()
    .multiply(other.quaternion)
    .multiply(new Quaternion(1, 0, 0, 0).invert())
  const start = new Vector3(-LENGTH / 2, 0, 0).applyQuaternion(other.quaternion)
  const way = start.add(other.position).sub(middle).applyQuaternion(back)
  const about = new Vector3(turned.x, turned.y, turned.z)
  return {
    gap: way.dot(DIAGONAL),
    aside: way.clone().projectOnPlane(DIAGONAL).length(),
    askew: about.projectOnPlane(DIAGONAL).length(),
    turn: 2 * Math.atan2(turned.x * Math.sqrt(3), turned.w),
  }
}

test('no joint of the ring ever does more than slide along its diagonal and turn about it', () => {
  for (const { shape, along, open } of MOMENTS) {
    const { poses } = standingFrom(shape)(along, open)
    poses.forEach((pose, i) => {
      const { gap, aside, askew, turn } = jointOf(pose, poses[(i + 1) % TIMBERS])
      const at = `joint ${i}, ${along} of the way from the ${shape}`
      assert.ok(aside < 1e-6 && askew < 1e-6, `${at}: ${aside} ${askew}`)
      assert.ok(gap > -1e-6 && gap < 1.65, `${at}: open ${gap}`)
      // While the timbers are in each other they may slide, and that is all.
      const off = Math.abs(turn / THIRD - Math.round(turn / THIRD)) * THIRD
      if (gap < 0.6) assert.ok(off < 2e-3, `${at}: open ${gap} and turned by ${off}`)
    })
  }
})

test('no timber ever meets another', () => {
  for (const { shape, along, open } of MOMENTS) {
    const all = bodies(standingFrom(shape)(along, open).poses)
    all.forEach((body, i) => {
      for (let j = i + 1; j < TIMBERS; j++) {
        assert.ok(!clash(body, all[j]), `${i} and ${j}, ${along} of the way from the ${shape}`)
      }
    })
  }
})

test('each way ends at the shape that the next one begins with', () => {
  for (const shape of SHAPES) {
    const there = standingFrom(shape)(1, 0).poses
    const next = standingFrom(after(shape))(0, 0).poses
    there.forEach((pose, i) => {
      assert.ok(pose.position.distanceTo(next[i].position) < 1e-6)
      assert.ok(pose.quaternion.angleTo(next[i].quaternion) < 1e-6)
    })
  }
})

/** What a ring of eight looks like from any side, from any timber, and in a mirror. */
function named(turns: readonly number[]) {
  const all = [turns, turns.map((turn) => (3 - turn) % 3)].flatMap((ring) =>
    [ring, [...ring].reverse()].flatMap((way) =>
      way.map((_, i) => [...way.slice(i), ...way.slice(0, i)].join('')),
    ),
  )
  return all.sort()[0]
}

test('eight timbers close in three shapes, and in no other', () => {
  const found = new Set<string>()
  for (let n = 0; n < 3 ** TIMBERS; n++) {
    const turns = Array.from({ length: TIMBERS }, (_, i) => Math.floor(n / 3 ** i) % 3)
    const places = new Set<string>()
    let pose: Pose = { position: new Vector3(), quaternion: new Quaternion() }
    for (const turn of turns) {
      const { middle, pose: next } = follow(pose, turn * THIRD, 0)
      places.add(
        middle
          .divideScalar(LENGTH / 2)
          .round()
          .toArray()
          .join(),
      )
      pose = next
    }
    const back = pose.position.length() < 1e-6 && pose.quaternion.angleTo(new Quaternion()) < 1e-6
    if (back && places.size === TIMBERS) found.add(named(turns))
  }
  const shapes = SHAPES.map((shape) => {
    const poses = standingFrom(shape)(0, 0).poses
    const turns = poses.map((pose, i) => jointOf(pose, poses[(i + 1) % TIMBERS]).turn / THIRD)
    return named(turns.map((turn) => (Math.round(turn) + 3) % 3))
  })
  assert.deepEqual([...found].sort(), [...shapes].sort())
})

test('the shapes are what they are called', () => {
  const size = (shape: Shape) => {
    const { poses } = standingFrom(shape)(0, 0)
    return (['x', 'y', 'z'] as const).map((axis) => {
      const on = poses.flatMap(({ position, quaternion }) =>
        [-1, 1].map(
          (end) =>
            new Vector3((end * LENGTH) / 2, 0, 0).applyQuaternion(quaternion).add(position)[axis],
        ),
      )
      return Math.round((Math.max(...on) - Math.min(...on)) / LENGTH)
    })
  }
  assert.deepEqual(size('frame'), [3, 0, 1])
  // As high as it is wide, and its seat goes back two timbers.
  assert.deepEqual(size('chair'), [1, 1, 2])
  assert.deepEqual(size('cube'), [1, 1, 1])
})

/** Ways to go, evenly all around. */
const WAYS = Array.from({ length: 60 }, (_, n) => {
  const up = 1 - (2 * n + 1) / 60
  const out = Math.sqrt(1 - up * up)
  return new Vector3(out * Math.cos(n * 2.39996), up, out * Math.sin(n * 2.39996))
})

test('no timber can be the last one in, and no two halves can be pushed together', () => {
  for (const shape of SHAPES) {
    const { poses } = standingFrom(shape)(0, 0)
    const all = bodies(poses)
    all.forEach((body, i) => {
      const beside = [all[(i + 1) % TIMBERS], all[(i + TIMBERS - 1) % TIMBERS]]
      for (const way of WAYS) {
        const at = new Matrix4().setPosition(way.clone().multiplyScalar(0.05)).multiply(body.at)
        const stuck = beside.some((other) => clash({ ...body, at }, other))
        assert.ok(stuck, `timber ${i} of the ${shape} goes out towards ${way.toArray()}`)
      }
    })
    // Two joints that open while all the others stay shut would have to open along one line.
    const diagonals = poses.map(({ quaternion }) => DIAGONAL.clone().applyQuaternion(quaternion))
    diagonals.forEach((one, i) => {
      diagonals.forEach((other, k) => {
        assert.ok(one.dot(other) > -0.99, `the ${shape} parts at joints ${i} and ${k}`)
      })
    })
  }
})

test('the ring nearest to one that does not close is closed', () => {
  const loose = { turns: [0.3, 4.4, 2.2, 0.2], gaps: [0.9, 0.9, 0.9, 0.9] }
  assert.ok(strayOf(loose).length() > 0.05)
  const ring = closed(loose)
  assert.ok(strayOf(ring).length() < 1e-9)
  assert.ok(ring.turns.every((turn, i) => Math.abs(turn - loose.turns[i]) < 0.3))
  assert.equal(posesOf(ring).length, 2 * JOINTS)
})

test('it lies on the floor when it is closed, and is off it when it is open', () => {
  for (const { shape, along, open } of MOMENTS) {
    const low = boxOf(standingFrom(shape)(along, open).poses).min.y
    if (open === 0) assert.ok(Math.abs(low) < 1e-6, `${low}`)
    else assert.ok(low > -1e-6, `${low}, ${along} of the way from the ${shape}`)
    if (open === 1) assert.ok(low > 0.2, `${low}, ${along} of the way from the ${shape}`)
  }
})

test('nothing pushes the ring round: it turns over with what its timbers do', () => {
  for (const shape of SHAPES) {
    const standing = standingFrom(shape)
    const steps = 100
    const at = (i: number) =>
      standing(i / steps, 1).poses.flatMap(({ position, quaternion }) =>
        [-1, 1].map((end) =>
          new Vector3(end * (LENGTH / 2 + 0.5), 0, 0).applyQuaternion(quaternion).add(position),
        ),
      )
    let [spun, least, most] = [0, 0, 0]
    for (let i = 1; i <= steps; i++) {
      const [was, is] = [at(i - 1), at(i)]
      const middle = is.reduce((sum, { y }) => sum + y, 0) / is.length
      const before = was.reduce((sum, { y }) => sum + y, 0) / was.length
      let [push, weight] = [0, 0]
      is.forEach((point, k) => {
        const [y, z] = [(point.y - middle + was[k].y - before) / 2, (point.z + was[k].z) / 2]
        const [up, on] = [point.y - middle - (was[k].y - before), point.z - was[k].z]
        push += y * on - z * up
        weight += y * y + z * z
      })
      spun += push / weight
      least = Math.min(least, spun)
      most = Math.max(most, spun)
    }
    // In degrees. The shapes themselves lie a quarter or half of a turn apart.
    assert.ok(most - least < (10 * Math.PI) / 180, `${shape}: ${most - least}`)
  }
})

test('no joint jumps on the way', () => {
  for (const shape of SHAPES) {
    const way = wayFrom(shape)
    let last = way(0).ring
    for (let i = 1; i <= 200; i++) {
      const { ring } = way(i / 200)
      ring.turns.forEach((turn, k) => {
        assert.ok(Math.abs(turn - last.turns[k]) < 0.05, `it turns by ${turn - last.turns[k]}`)
        assert.ok(Math.abs(ring.gaps[k] - last.gaps[k]) < 0.02)
      })
      last = ring
    }
  }
})
