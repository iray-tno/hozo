import { Box3, Quaternion, Vector3 } from 'three'
import { LENGTH } from './joint.ts'
import { middlesOf, type Pose, posesOf } from './ring.ts'
import { type Shape, through, wayFrom } from './ways.ts'

// The ring in the room: it lies on the floor, which is at 0, rises as it opens, and
// comes down again when the next shape closes.

/** How far it is above the floor while it changes. */
const HOVER = 0.35

const ACROSS = new Vector3(1, 0, 0)
const HALVES = [LENGTH / 2 + 0.5, 0.5, 0.5]

/** The room that the timbers take up. */
export function boxOf(poses: readonly Pose[]) {
  const box = new Box3()
  const edge = new Vector3()
  for (const { position, quaternion } of poses) {
    // How far a timber reaches along each axis, whichever way it lies.
    const reach = HALVES.reduce((sum, half, i) => {
      const [x, y, z] = edge.set(0, 0, 0).setComponent(i, half).applyQuaternion(quaternion)
      return sum.add(edge.set(Math.abs(x), Math.abs(y), Math.abs(z)))
    }, new Vector3())
    box.expandByPoint(edge.copy(position).add(reach))
    box.expandByPoint(edge.copy(position).sub(reach))
  }
  return box
}

const lowestOf = (poses: readonly Pose[]) => boxOf(poses).min.y

export interface Standing {
  poses: Pose[]
  /** Where the light in each joint is, and how far that joint is open. */
  lights: { position: Vector3; gap: number }[]
}

const smooth = (part: number) => part * part * (3 - 2 * part)

/** Where every timber is, on the way from a shape to the next one. */
export function standingFrom(shape: Shape) {
  const way = wayFrom(shape)
  /** About the middle of all the timbers. */
  const hanging = (along: number, open: number): Standing => {
    const { ring, lying } = way(along, open)
    const turned = new Quaternion().setFromAxisAngle(ACROSS, lying)
    const poses = posesOf(ring).map(({ position, quaternion }) => ({
      position: position.applyQuaternion(turned),
      quaternion: quaternion.premultiply(turned),
    }))
    const middle = poses
      .reduce((sum, { position }) => sum.add(position), new Vector3())
      .divideScalar(poses.length)
    for (const { position } of poses) position.sub(middle)
    const gaps = [...ring.gaps, ...[...ring.gaps].reverse()]
    const lights = middlesOf(ring).map((position, i) => ({
      position: position.applyQuaternion(turned).sub(middle),
      gap: gaps[i],
    }))
    return { poses, lights }
  }
  const air = through(
    [0, 0.2, 0.4, 0.6, 0.8, 1].map((along) => HOVER - lowestOf(hanging(along, 1).poses)),
  )
  const [from, to] = [0, 1].map((along) => -lowestOf(hanging(along, 0).poses))
  return (along: number, open: number): Standing => {
    const standing = hanging(along, open)
    const floor = from + (to - from) * smooth(along)
    const height = floor + (air(along) - floor) * open
    for (const { position } of standing.poses) position.y += height
    for (const { position } of standing.lights) position.y += height
    return standing
  }
}
