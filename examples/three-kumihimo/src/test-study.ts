import assert from 'node:assert/strict'
import { Color, type DataTexture, type Material, Mesh, Vector3 } from 'three'
import { STRANDS } from './braid.ts'
import type { createKumihimoScene } from './scene.ts'

/** What the tests of the scene share: it is drawn from a texture, which only they read back. */

export type Study = ReturnType<typeof createKumihimoScene>
export const FRAME = 1 / 60

export function play(study: Study, seconds: number, watch = () => {}) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    study.play(FRAME)
    watch()
  }
}

/** Runs on until nothing moves any more, and says how long that took. */
export function settle(study: Study) {
  let seconds = 0
  while (study.advance(FRAME)) {
    seconds += FRAME
    assert.ok(seconds < 8, 'it does not come to an end')
  }
  return seconds
}

export function strandsOf(study: Study) {
  const found: Mesh[] = []
  study.scene.traverse((object) => {
    if (object instanceof Mesh && object.customDepthMaterial) found.push(object)
  })
  assert.equal(found.length, 1)
  return found[0]
}

export function uniformsOf(material: Material) {
  const uniforms: Record<string, { value: unknown }> = {}
  material.onBeforeCompile(
    { uniforms, vertexShader: '', fragmentShader: '' } as never,
    undefined as never,
  )
  return uniforms
}

/** What the shader is given of a strand: from the old end of the cord, at 0, to the hand. */
export function pointsOf(study: Study) {
  const { image } = uniformsOf(strandsOf(study).material as Material).lines.value as DataTexture
  const { data, width } = image as { data: Float32Array; width: number }
  const read = (strand: number, point: number) => {
    const at = (strand * 2 * width + point) * 4
    const [x, y, z, loose] = data.subarray(at, at + 4)
    const [r, g, b, made] = data.subarray(at + width * 4, at + width * 4 + 4)
    return { place: new Vector3(x, y, z), loose, colour: new Color(r, g, b), made }
  }
  return { count: width, read }
}

export function linesOf(study: Study) {
  const { count, read } = pointsOf(study)
  return Array.from({ length: STRANDS }, (_, strand) =>
    Array.from({ length: count }, (_, point) => read(strand, point)),
  )
}
