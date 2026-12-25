import assert from 'node:assert/strict'
import {
  type BufferGeometry,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Triangle,
  Vector3,
} from 'three'
import { DEPTH, PITCH, WEB, WIDTH } from './loom.ts'
import type { createChidoriScene } from './scene.ts'
import { ROWS } from './weave.ts'

/** What the tests of the scene share: they look at the pieces it draws, not at how it got them. */

export type Study = ReturnType<typeof createChidoriScene>
export const FRAME = 1 / 60

export function play(study: Study, seconds: number, watch = () => {}, step = FRAME) {
  for (let i = 0; i < Math.round(seconds / step); i++) {
    study.play(step)
    watch()
  }
}

/** Runs on until nothing moves any more, and says how long that took. */
export function settle(study: Study, watch = () => {}) {
  let seconds = 0
  while (study.advance(FRAME)) {
    seconds += FRAME
    watch()
    assert.ok(seconds < 12, 'it does not come to an end')
  }
  return seconds
}

export function meshesOf(study: Study) {
  const found: InstancedMesh[] = []
  study.scene.traverse((object) => {
    if (object instanceof InstancedMesh) found.push(object)
  })
  return found
}

export function uniformsOf(material: Material) {
  const uniforms: Record<string, { value: unknown }> = {}
  material.onBeforeCompile(
    { uniforms, vertexShader: '', fragmentShader: '' } as never,
    undefined as never,
  )
  return uniforms
}

/** The triangles of a piece, where they face and where they say they do. */
export function trianglesOf(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  return Array.from({ length: position.count / 3 }, (_, i) => {
    const triangle = new Triangle()
    triangle.setFromAttributeAndIndices(position, i * 3, i * 3 + 1, i * 3 + 2)
    return {
      area: triangle.getArea(),
      middle: triangle.getMidpoint(new Vector3()),
      faces: triangle.getNormal(new Vector3()),
      says: new Vector3().fromBufferAttribute(normal, i * 3),
    }
  })
}

/** What a piece has for a face at either end: how large, and how far in front of its middle. */
export function endsOf(geometry: BufferGeometry) {
  const triangles = trianglesOf(geometry)
  return [-1, 1].map((end) => {
    const own = triangles.filter(({ faces }) => faces.x * end > 0.5)
    const area = own.reduce((sum, triangle) => sum + triangle.area, 0)
    const out = own.reduce((sum, { area, middle }) => sum + area * middle.z, 0)
    return { area, out: area && out / area }
  })
}

/** A stretch of a bar as it is drawn, in the lattice. */
export interface Piece {
  /** Where its two ends are, along the bar. */
  from: number
  to: number
  /** How far it is out of the lattice there. */
  zFrom: number
  zTo: number
  /** How much of the depth of the bar there is, measured from its middle. */
  back: number
  front: number
  /** And how far in front of its middle the face at either end is. */
  ends: number[]
  light: boolean
  /** The tree it is from, and where in it. */
  seed: number
  along: number
}

export interface Bar {
  /** Which one across, counted from below, or where an upright one is. */
  at: number
  pieces: Piece[]
}

/** All bars, put together from the pieces. */
export function barsOf(study: Study) {
  const rows: Bar[] = Array.from({ length: ROWS }, (_, at) => ({ at, pieces: [] }))
  const columns = new Map<number, Bar>()
  const matrix = new Matrix4()
  const [x, y, z, middle] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  for (const mesh of meshesOf(study)) {
    // What is drawn of a bar between its two ends, whatever the shape of its ends.
    mesh.geometry.computeBoundingBox()
    const { min, max } = mesh.geometry.boundingBox ?? assert.fail()
    assert.ok(min.x === -0.5 && max.x === 0.5 && max.y - min.y === WIDTH)
    const bar = mesh.geometry.getAttribute('bar')
    const ends = endsOf(mesh.geometry)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      assert.ok(matrix.determinant() > 0, 'a piece is inside out')
      matrix.extractBasis(x, y, z)
      middle.setFromMatrixPosition(matrix)
      const stands = bar.getZ(i) < 0
      const long = stands ? x.y : x.x
      const place = stands ? middle.y : middle.x
      const depths = [min.z * z.z, max.z * z.z]
      const piece: Piece = {
        from: place - long / 2,
        to: place + long / 2,
        zFrom: middle.z - x.z / 2,
        zTo: middle.z + x.z / 2,
        back: Math.min(...depths),
        front: Math.max(...depths),
        ends: ends.map(({ out }) => out * z.z),
        light: Math.abs(bar.getZ(i)) === 2,
        seed: bar.getY(i),
        along: bar.getX(i),
      }
      if (stands) {
        const key = Math.round(middle.x * 1e4)
        const column = columns.get(key) ?? { at: middle.x, pieces: [] }
        columns.set(key, column)
        column.pieces.push(piece)
      } else rows[Math.round(middle.y / PITCH + (ROWS - 1) / 2)].pieces.push(piece)
    }
  }
  const uprights = [...columns.values()].sort((a, b) => a.at - b.at)
  for (const { pieces } of [...rows, ...uprights]) pieces.sort((a, b) => a.from - b.from)
  return { rows, uprights }
}

export const isNotched = ({ back, front }: Piece) => front - back < DEPTH - 0.01
export const heightOf = (row: number) => (row - (ROWS - 1) / 2) * PITCH

/** An upright bar is told by its tree, and they are numbered in the order they come in. */
export const numberOf = ({ pieces }: Bar) => (pieces[0].seed - 1000) / 17

/** How the bars across are cut where each upright one goes, and of which wood they are there. */
export function cutsOf(study: Study) {
  const { rows, uprights } = barsOf(study)
  const last = uprights[uprights.length - 2]
  const cuts = new Map<number, string>()
  for (const { pieces } of rows) {
    for (const piece of pieces) {
      if (!isNotched(piece)) continue
      const place = ((piece.from + piece.to) / 2 - last.at) / PITCH
      const number = numberOf(last) + Math.round(place)
      assert.ok(Math.abs(place - Math.round(place)) < 1e-3, 'a notch that nothing goes into')
      const { front, light, seed, along } = piece
      cuts.set(
        number,
        `${cuts.get(number) ?? ''}|${front > 0} ${light} ${seed} ${along.toFixed(2)}`,
      )
    }
  }
  return cuts
}

/**
 * How deep the bars are in one another where they are furthest, and nothing or less
 * if none is. `web` is how much a notch leaves, if it is to be something else.
 */
export function deepest(study: Study, web = WEB) {
  const { rows, uprights } = barsOf(study)
  const thick = (piece: Piece) => {
    if (!isNotched(piece)) return piece
    return piece.front > 0
      ? { ...piece, back: piece.front - web, notched: true }
      : { ...piece, front: piece.back + web, notched: true }
  }
  let most = Number.NEGATIVE_INFINITY
  for (const { at, pieces } of uprights) {
    const [left, right] = [at - WIDTH / 2, at + WIDTH / 2]
    for (const row of rows) {
      const y = heightOf(row.at)
      const own = thick(pieces.find(({ from, to }) => from < y && to > y) ?? assert.fail())
      for (const piece of row.pieces.map(thick)) {
        // What laps into the wood beside it is not there to be hit.
        const lap = 'notched' in piece ? (piece.to - piece.from - WIDTH) / 2 : 0
        const [from, to] = [piece.from + lap, piece.to - lap]
        const reach = [Math.max(left, from), Math.min(right, to)]
        if (reach[1] - reach[0] < 1e-3) continue
        for (const x of reach) {
          const z = MathUtils.mapLinear(x, piece.from, piece.to, piece.zFrom, piece.zTo)
          const inside = Math.min(own.front, z + piece.front) - Math.max(own.back, z + piece.back)
          most = Math.max(most, inside)
        }
      }
    }
  }
  return most
}
