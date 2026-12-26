import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3 } from 'three'

export type Point = readonly [x: number, y: number, z: number]

/** One flat face of a solid, its corners anticlockwise seen from outside. */
export interface Face {
  points: readonly Point[]
  /** Whether it was cut for a joint, and disappears when that closes. */
  cut: boolean
}

const name = (a: Vector3, b: Vector3) =>
  [a, b].map((p) => p.toArray().map((v) => Math.round(v * 1e6) || 0)).join('|')

/**
 * A mesh of a closed solid. The shading turns towards the next face within
 * `bevel` of an edge, as it does where wood has been eased with a plane, while
 * the faces themselves stay flat: two solids that fit still touch all over.
 *
 * Group 0 is the outside and group 1 what was cut for the joint. `edge` goes
 * from 0 on a face to 1 along the edge of a cut, and to -1 along any other.
 */
export function solid(faces: readonly Face[], bevel: number) {
  const polygons = faces.map(({ points, cut }) => {
    const corners = points.map((point) => new Vector3(...point))
    const normal = new Vector3()
    corners.forEach((corner, i) => {
      normal.add(new Vector3().crossVectors(corner, corners[(i + 1) % corners.length]))
    })
    return { corners, normal: normal.normalize(), cut }
  })
  const beyond = new Map<string, (typeof polygons)[number]>()
  for (const polygon of polygons) {
    polygon.corners.forEach((corner, i) => {
      beyond.set(name(polygon.corners[(i + 1) % polygon.corners.length], corner), polygon)
    })
  }

  const position: number[] = []
  const normals: number[] = []
  const edge: number[] = []
  const index: number[] = []
  const add = (point: Vector3, normal: Vector3, rim: number) => {
    position.push(...point.toArray())
    normals.push(...normal.toArray())
    edge.push(rim)
    return edge.length - 1
  }
  const geometry = new BufferGeometry()

  for (const group of [0, 1]) {
    const start = index.length
    for (const { corners, normal, cut } of polygons) {
      if (cut !== (group === 1)) continue
      const next = (i: number) => (i + 1) % corners.length
      const inward = corners.map((corner, i) =>
        new Vector3().subVectors(corners[next(i)], corner).normalize().cross(normal).negate(),
      )
      const inner = corners.map((corner, i) => {
        const before = inward[(i + corners.length - 1) % corners.length]
        const reach = bevel / (1 + before.dot(inward[i]))
        return corner.clone().addScaledVector(before, reach).addScaledVector(inward[i], reach)
      })
      const across = new Vector3().subVectors(corners[1], corners[0]).normalize()
      const up = new Vector3().crossVectors(normal, across)
      const flat = inner.map((point) => new Vector2(point.dot(across), point.dot(up)))
      const middle = inner.map((point) => add(point, normal, 0))
      for (const [a, b, c] of ShapeUtils.triangulateShape(flat, [])) {
        index.push(middle[a], middle[b], middle[c])
      }
      corners.forEach((corner, i) => {
        const neighbour = beyond.get(name(corner, corners[next(i)]))
        if (!neighbour) throw new Error('the faces do not close')
        const convex = neighbour.normal.dot(inward[i]) < 0
        const rim = convex ? normal.clone().add(neighbour.normal).normalize() : normal
        const seam = cut || neighbour.cut ? 1 : -1
        const a = add(corner, rim, seam)
        const b = add(corners[next(i)], rim, seam)
        const c = add(inner[next(i)], normal, 0)
        const d = add(inner[i], normal, 0)
        index.push(a, b, c, a, c, d)
      })
    }
    geometry.addGroup(start, index.length - start, group)
  }

  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 1))
  geometry.setIndex(index)
  return geometry
}
