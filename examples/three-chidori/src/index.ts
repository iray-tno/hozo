import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace, type WebGLRenderer } from 'three'

export { createChidoriScene } from './scene.ts'
export { CHIDORI_PATTERNS, type ChidoriPattern } from './weave.ts'

/** The light here is chosen for this curve, and the bars shade each other. */
export function configureChidoriRenderer(renderer: WebGLRenderer) {
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
}
