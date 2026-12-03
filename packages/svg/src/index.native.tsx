// The Native entry: every element, and the Skia filter renderer behind them.
//
// The elements live in `svg.native.tsx`, which does not reach Skia. Importing
// from here registers the renderer as well, so anything that reaches the
// package through its entry draws the 16 Skia-backed filters as before; a
// file `@hozo/metro` rewrites to the leaf modules is kept on this entry when
// it names one of them (`skia-registry.native.ts`).

import { registerSkiaFilteredSvg } from './skia-registry.native.ts'
import { SkiaFilteredSvg } from './skia-svg.native.tsx'

registerSkiaFilteredSvg(SkiaFilteredSvg)

export { Icon, type IconNode, type IconProps } from './icon.native.tsx'
export * from './svg.native.tsx'
