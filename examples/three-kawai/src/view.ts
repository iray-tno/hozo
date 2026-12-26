import { Box3, Vector3 } from 'three'
import { LENGTH } from './joint.ts'
import type { Pose } from './ring.ts'

/** Where a camera has to be for all of something to be in view. */
export interface Shot {
  target: Vector3
  distance: number
}

export interface View {
  /** The way round the camera stands, and how far it goes to either side of that. */
  yaw: number
  sway: number
  pitch: number
  /** How wide it sees for every unit away from it, and how high. */
  wide: number
  high: number
}

/** From what is looked at towards the camera. */
export const towards = (yaw: number, pitch: number) =>
  new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))

const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map(
  (i) => new Vector3((i & 1 ? 1 : -1) * (LENGTH / 2 + 0.5), i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5),
)

/** The nearest a camera can come to all of the timbers, whichever way it sways. */
export function shotOf(poses: readonly Pose[], { yaw, sway, pitch, wide, high }: View): Shot {
  const corners = poses.flatMap(({ position, quaternion }) =>
    CORNERS.map((corner) => corner.clone().applyQuaternion(quaternion).add(position)),
  )
  const [middle, ...sides] = [0, -sway, sway].map((turn) => {
    const back = towards(yaw + turn, pitch)
    const right = new Vector3(0, 1, 0).cross(back).normalize()
    const across = [
      { axis: right, slope: wide },
      { axis: back.clone().cross(right), slope: high },
    ]
    return { back, across }
  })
  const target = new Box3().setFromPoints(corners).getCenter(new Vector3())
  /** How far back a camera has to be to see a point, and not lose it at one side or the other. */
  const needs = (back: Vector3, axis: Vector3, slope: number) => {
    const at = new Vector3()
    let [one, other] = [0, 0]
    for (const corner of corners) {
      at.copy(corner).sub(target)
      const near = at.dot(back)
      const out = at.dot(axis) / slope
      one = Math.max(one, near + out)
      other = Math.max(other, near - out)
    }
    return [one, other]
  }
  // What is near looks larger, so the middle of the picture is not the middle of the box.
  for (let round = 0; round < 4; round++) {
    for (const { axis, slope } of middle.across) {
      const [one, other] = needs(middle.back, axis, slope)
      target.addScaledVector(axis, ((one - other) / 2) * slope)
    }
  }
  const distance = Math.max(
    ...[middle, ...sides].flatMap(({ back, across }) =>
      across.flatMap(({ axis, slope }) => needs(back, axis, slope)),
    ),
  )
  return { target, distance }
}
