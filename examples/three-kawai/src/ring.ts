import { Matrix3, Quaternion, Vector3 } from 'three'
import { LENGTH } from './joint.ts'

// Eight timbers in a ring that never comes apart. All that a joint can do is to slide
// along the diagonal of its cube and, once it is out, to turn about it. The ring is
// its own mirror image at every moment: two timbers lie across the mirror, three are
// on this side of it, and three on the other. So one half says all there is to say.
//
//   7 ─ 0 ─ 1      Timbers 0 and 4 lie across the mirror, along `x`.
//   │       │      Joint `i` is between timber `i` and the next one. Four of them
//   6       2      are on this side; 7, 6, 5 and 4 are their mirror images.
//   │       │
//   5 ─ 4 ─ 3

export const TIMBERS = 8
/** The joints on one side of the mirror. */
export const JOINTS = TIMBERS / 2

/** What the joints on this side do: how far each is turned, and how far it is open. */
export interface Ring {
  turns: readonly number[]
  gaps: readonly number[]
}

/** A third of the way round. The timbers of a joint fit again after each. */
export const THIRD = (Math.PI * 2) / 3

/** Along the diagonal of the cube that a joint fills, and what a joint turns about. */
export const DIAGONAL = new Vector3(1, 1, 1).normalize()
/** A timber's own mirror image, end over end: the next one lies this way when it goes straight on. */
const OVER = new Quaternion(1, 0, 0, 0)

export interface Pose {
  position: Vector3
  quaternion: Quaternion
}

/** From one timber to the next, and where the joint between them has its middle and its axis. */
export function follow({ position, quaternion }: Pose, turn: number, gap: number) {
  const axis = DIAGONAL.clone().applyQuaternion(quaternion)
  const middle = new Vector3(LENGTH / 2, 0, 0).applyQuaternion(quaternion).add(position)
  const turned = new Quaternion()
    .setFromAxisAngle(DIAGONAL, turn)
    .premultiply(quaternion)
    .multiply(OVER)
  const pose: Pose = {
    position: new Vector3(LENGTH / 2, 0, 0)
      .applyQuaternion(turned)
      .add(middle)
      .addScaledVector(axis, gap),
    quaternion: turned,
  }
  return { axis, middle, pose }
}

/** Timbers 0 to 4, the first at the origin and along `x`. */
function halfOf({ turns, gaps }: Ring) {
  const poses: Pose[] = [{ position: new Vector3(), quaternion: new Quaternion() }]
  const joints = turns.map((turn, i) => {
    const joint = follow(poses[i], turn, gaps[i])
    poses.push(joint.pose)
    return joint
  })
  return { poses, joints }
}

/** The same thing on the other side of the mirror. */
const mirrored = ({ position: { x, y, z }, quaternion: q }: Pose): Pose => ({
  position: new Vector3(-x, y, z),
  quaternion: new Quaternion(q.x, -q.y, -q.z, q.w),
})

/** All eight timbers, the first at the origin and along `x`. */
export function posesOf(ring: Ring): Pose[] {
  const { poses } = halfOf(ring)
  return [...poses, ...poses.slice(1, JOINTS).reverse().map(mirrored)]
}

/** The middle of every joint, half way between the two timbers that it parts. */
export function middlesOf(ring: Ring): Vector3[] {
  const middles = halfOf(ring).joints.map(({ axis, middle }, i) =>
    middle.clone().addScaledVector(axis, ring.gaps[i] / 2),
  )
  return [...middles, ...middles.map(({ x, y, z }) => new Vector3(-x, y, z)).reverse()]
}

/** How far the ring is from closing: the timber across the mirror has to lie straight through it. */
export function strayOf(ring: Ring) {
  const { position, quaternion } = halfOf(ring).poses[JOINTS]
  const along = new Vector3(1, 0, 0).applyQuaternion(quaternion)
  return new Vector3(position.x, along.y, along.z)
}

/** How much less it takes to turn a joint a little than to open it a little. */
const SLIDE = 0.36

/** The ring nearest to this one that is closed all the way round. */
export function closed(ring: Ring): Ring {
  const turns = [...ring.turns]
  const gaps = [...ring.gaps]
  for (let round = 0; round < 12; round++) {
    const { poses, joints } = halfOf({ turns, gaps })
    const { position, quaternion } = poses[JOINTS]
    const along = new Vector3(1, 0, 0).applyQuaternion(quaternion)
    const stray = new Vector3(position.x, along.y, along.z)
    if (stray.length() < 1e-9) break
    // What a little of each does to the last timber.
    const ways = joints.map(({ axis, middle }) => {
      const swing = axis.clone().cross(position.clone().sub(middle))
      const tilt = axis.clone().cross(along)
      return { turn: new Vector3(swing.x, tilt.y, tilt.z), slide: new Vector3(axis.x, 0, 0) }
    })
    const sum = new Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0)
    for (const { turn, slide } of ways) {
      for (const [v, weight] of [
        [turn, 1],
        [slide, SLIDE],
      ] as const) {
        const [x, y, z] = v.toArray()
        const more = [x * x, x * y, x * z, y * x, y * y, y * z, z * x, z * y, z * z]
        more.forEach((value, i) => {
          sum.elements[i] += value * weight
        })
      }
    }
    // The least that brings it back, shared out among them all.
    const share = stray.applyMatrix3(sum.invert())
    ways.forEach(({ turn, slide }, i) => {
      turns[i] -= turn.dot(share)
      gaps[i] -= slide.dot(share) * SLIDE
    })
  }
  return { turns, gaps }
}
