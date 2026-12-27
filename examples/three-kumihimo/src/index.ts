import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace, type WebGLRenderer } from 'three'

export { KUMIHIMO_PATTERNS, type KumihimoPattern } from './dye.ts'
export { createKumihimoScene } from './scene.ts'

/** The light here is chosen for this curve, and the strands shade each other. */
export function configureKumihimoRenderer(renderer: WebGLRenderer) {
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
}
