import { type Face, type Point, solid } from '@hozo/example-three-common'
import { Color, Euler, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three'
import { DOWN } from './joint.ts'

/** A rectangle on the ground. */
export type Slab = readonly [left: number, back: number, right: number, front: number]

/** The one the pillar stands on. It is long, because the foot comes forward on it. */
const UNDER: Slab = [-1.05, -0.9, 0.95, 2.1]
const EDGE = 9
const GAP = 0.018
const THICK = 0.4

function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

/** Paving stones all around the one under the pillar. */
export function slabs(): Slab[] {
  const random = createRandom(11)
  const split = (slab: Slab): Slab[] => {
    const [left, back, right, front] = slab
    const [wide, deep] = [right - left, front - back]
    if (Math.max(wide, deep) < 1.5 + random()) return [slab]
    const at = 0.36 + 0.28 * random()
    if (wide > deep) {
      const x = left + wide * at
      return [...split([left, back, x, front]), ...split([x, back, right, front])]
    }
    const z = back + deep * at
    return [...split([left, back, right, z]), ...split([left, z, right, front])]
  }
  const [left, back, right, front] = UNDER
  const around: Slab[] = [
    [-EDGE, -EDGE, EDGE, back],
    [-EDGE, back, left, front],
    [right, back, EDGE, front],
    [-EDGE, front, EDGE, EDGE],
  ]
  return [UNDER, ...around.flatMap(split)]
}

/** A stone one by one by one, to be made as large as each of them is. */
function block(): Face[] {
  const [low, high] = [-0.5, 0.5]
  const face = (...points: Point[]): Face => ({ points, cut: false })
  return [
    face([low, 0, high], [high, 0, high], [high, 0, low], [low, 0, low]),
    face([low, -1, low], [high, -1, low], [high, -1, high], [low, -1, high]),
    face([low, -1, high], [high, -1, high], [high, 0, high], [low, 0, high]),
    face([high, -1, high], [high, -1, low], [high, 0, low], [high, 0, high]),
    face([high, -1, low], [low, -1, low], [low, 0, low], [high, 0, low]),
    face([low, -1, low], [low, -1, high], [low, 0, high], [low, 0, low]),
  ]
}

export function createGround(material: Material) {
  const random = createRandom(5)
  const stones = slabs()
  const mesh = new InstancedMesh(solid(block(), 0.03), material, stones.length)
  const matrix = new Matrix4()
  const tone = new Color()
  stones.forEach(([left, back, right, front], i) => {
    // None is quite level but the one that carries the pillar, and none sticks out.
    const lean = i > 0 ? 0.012 : 0
    const tilt = new Euler((random() - 0.5) * lean, 0, (random() - 0.5) * lean)
    const sunk = i > 0 ? 0.012 + random() * 0.02 : 0
    matrix.compose(
      new Vector3((left + right) / 2, -DOWN - sunk, (back + front) / 2),
      new Quaternion().setFromEuler(tilt),
      new Vector3(right - left - GAP, THICK, front - back - GAP),
    )
    mesh.setMatrixAt(i, matrix)
    const shade = 0.74 + random() * 0.4
    mesh.setColorAt(i, tone.setRGB(shade, shade * (0.96 + random() * 0.05), shade * 0.95))
  })
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  return mesh
}
