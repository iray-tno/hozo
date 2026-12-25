import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace, type WebGLRenderer } from 'three'

export { createKanawaScene } from './scene.ts'
export { KANAWA_STEPS, type KanawaStep } from './timeline.ts'

/** The light here is chosen for this curve, and the timbers shade each other. */
export function configureKanawaRenderer(renderer: WebGLRenderer) {
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
}
