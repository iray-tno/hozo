import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
} from 'three'
import { DEPTH, WEB, WIDTH } from './loom.ts'

/** The long edges of a bar are planed off by this much. */
const EDGE = 0.17
const Y = WIDTH / 2
const Z = DEPTH / 2

type Outline = [y: number, z: number][]

/** A bar, seen from its end. */
const WHOLE: Outline = [
  [Y, Z - EDGE],
  [Y - EDGE, Z],
  [-Y + EDGE, Z],
  [-Y, Z - EDGE],
  [-Y, -Z + EDGE],
  [-Y + EDGE, -Z],
  [Y - EDGE, -Z],
  [Y, -Z + EDGE],
]

/** What a notch in its back leaves, and what it takes. */
const LEFT: Outline = [WHOLE[0], WHOLE[1], WHOLE[2], WHOLE[3], [-Y, Z - WEB], [Y, Z - WEB]]
const TAKEN: Outline = [[Y, Z - WEB], [-Y, Z - WEB], WHOLE[4], WHOLE[5], WHOLE[6], WHOLE[7]]

const turned = (outline: Outline) => outline.map(([y, z]): Outline[number] => [-y, -z])

/**
 * A piece of a bar, one long and along `x`, and the faces at its two ends. A bar
 * has faces only where it has a surface: one between two of its pieces would show
 * where it is cut open.
 */
function piece(outline: Outline, first?: Outline, last?: Outline) {
  const position: number[] = []
  const normal: number[] = []
  const face = (corners: number[][], facing: number[]) => {
    for (let i = 1; i < corners.length - 1; i++) {
      for (const corner of [corners[0], corners[i], corners[i + 1]]) {
        position.push(...corner)
        normal.push(...facing)
      }
    }
  }
  outline.forEach(([y, z], i) => {
    const [toY, toZ] = outline[(i + 1) % outline.length]
    const long = Math.hypot(toY - y, toZ - z)
    const corners = [
      [-0.5, toY, toZ],
      [0.5, toY, toZ],
      [0.5, y, z],
      [-0.5, y, z],
    ]
    face(corners, [0, (toZ - z) / long, (y - toY) / long])
  })
  if (first) face(first.map(([y, z]) => [-0.5, y, z]).reverse(), [-1, 0, 0])
  if (last)
    face(
      last.map(([y, z]) => [0.5, y, z]),
      [1, 0, 0],
    )
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  return geometry
}

/** The pieces that a bar is made of, those at a notch with what is left of it in front. */
export const PIECES = {
  /** At a notch. */
  notched: () => piece(LEFT),
  /** From one notch to the next on the same side of the bar. */
  same: () => piece(WHOLE, TAKEN, TAKEN),
  /** From one notch to the next on its other side. */
  other: () => piece(WHOLE, TAKEN, turned(TAKEN)),
  /** From its end to a notch, and from a notch to its end. */
  first: () => piece(WHOLE, WHOLE, TAKEN),
  last: () => piece(WHOLE, TAKEN, WHOLE),
}

/** Many of one piece, and where each of them is. */
export function createPieces(
  geometry: BufferGeometry,
  material: Material,
  depth: Material,
  most: number,
) {
  const mesh = new InstancedMesh(geometry, material, most)
  const bar = new InstancedBufferAttribute(new Float32Array(most * 4), 4)
  geometry.setAttribute('bar', bar)
  mesh.customDepthMaterial = depth
  mesh.castShadow = true
  mesh.receiveShadow = true
  // They are all over the picture, and a press lands on something simpler.
  mesh.frustumCulled = false
  mesh.raycast = () => {}

  const matrix = mesh.instanceMatrix.array
  function put(back: boolean, along: number, seed: number, light: boolean, stands: boolean) {
    const at = mesh.count++
    const face = back ? -1 : 1
    bar.setXYZW(at, along, seed, (light ? 2 : 1) * (stands ? -1 : 1), face)
    matrix.fill(0, at * 16, at * 16 + 15)
    matrix[at * 16 + 10] = face
    matrix[at * 16 + 15] = 1
    return { i: at * 16, face }
  }

  return {
    mesh,
    clear() {
      mesh.count = 0
      mesh.instanceMatrix.needsUpdate = true
      bar.needsUpdate = true
    },
    /** A piece of a bar across, that is as far out of line as `z` says at either end. */
    lay(
      from: number,
      to: number,
      y: number,
      zFrom: number,
      zTo: number,
      back: boolean,
      along: number,
      seed: number,
      light: boolean,
    ) {
      const { i, face } = put(back, along, seed, light, false)
      matrix[i] = to - from
      matrix[i + 2] = zTo - zFrom
      matrix[i + 5] = face
      matrix[i + 12] = (from + to) / 2
      matrix[i + 13] = y
      matrix[i + 14] = (zFrom + zTo) / 2
    },
    /** A piece of an upright one. */
    stand(x: number, from: number, to: number, back: boolean, seed: number, light: boolean) {
      const middle = (from + to) / 2
      const { i, face } = put(back, middle, seed, light, true)
      matrix[i + 1] = to - from
      matrix[i + 4] = -face
      matrix[i + 12] = x
      matrix[i + 13] = middle
    },
  }
}
