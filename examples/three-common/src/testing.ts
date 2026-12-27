// What the tests of a joint need to know of its solids. No scene uses it.
import { Box3, type Matrix4, Vector3 } from 'three'
import type { Face } from './solid.ts'

/** How far under its surface the points of a solid's skin are. */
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
export function inside(faces: readonly Face[], point: Vector3) {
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
export function skinOf(
  faces: readonly Face[],
  spacing: number,
  keep: (point: Vector3) => boolean = () => true,
) {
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

/** A solid somewhere, and the points of its skin that are looked at. */
export interface Body {
  faces: readonly Face[]
  skin: readonly Vector3[]
  at: Matrix4
}

/** Whether two solids are in each other. */
export function clash(a: Body, b: Body) {
  const intoB = b.at.clone().invert().multiply(a.at)
  const intoA = a.at.clone().invert().multiply(b.at)
  const point = new Vector3()
  return (
    a.skin.some((p) => inside(b.faces, point.copy(p).applyMatrix4(intoB))) ||
    b.skin.some((p) => inside(a.faces, point.copy(p).applyMatrix4(intoA)))
  )
}

/** Points spread evenly through a box. */
export function throughout(count: number, least: Vector3, most: Vector3) {
  return Array.from({ length: count }, (_, i) => {
    const part = (step: number) => ((i + 0.5) * step) % 1
    return new Vector3(part(Math.SQRT2), part(Math.sqrt(3)), part(Math.sqrt(5)))
      .multiply(most.clone().sub(least))
      .add(least)
  })
}
