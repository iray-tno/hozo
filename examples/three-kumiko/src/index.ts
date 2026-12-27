import { ACESFilmicToneMapping, SRGBColorSpace, type WebGLRenderer } from 'three'

export { KUMIKO_PATTERNS, type KumikoPattern } from './lattice.ts'
export { createKumikoScene } from './scene.ts'

/** The light here is chosen for this curve. No shadow map: the paper lights the pieces. */
export function configureKumikoRenderer(renderer: WebGLRenderer) {
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
}
