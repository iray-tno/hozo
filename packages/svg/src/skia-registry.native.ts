// Where the Native `Svg` root finds the Skia filter renderer (#2503).
//
// The root cannot import `skia-svg.native.tsx` itself. Metro bundles every
// static `require` it sees, including the one inside `getSkiaModule`, and it
// does not tree-shake -- so a root that imported the renderer put Skia's
// JavaScript, its reconciler and Reanimated into every app that drew one
// `Svg` and had Skia installed, filter or not. The package entry registers
// the renderer instead; `@hozo/metro` keeps a file on that entry when it names
// one of the 16 Skia-backed filter elements, and gives every other file the
// root alone.

import type { ForwardRefExoticComponent, RefAttributes } from 'react'
import type * as NativeSvg from 'react-native-svg'

export type SkiaFilteredSvgComponent = ForwardRefExoticComponent<
  NativeSvg.SvgProps & { className?: string } & RefAttributes<NativeSvg.Svg>
>

let renderer: SkiaFilteredSvgComponent | undefined

export function registerSkiaFilteredSvg(component: SkiaFilteredSvgComponent): void {
  renderer = component
}

export function skiaFilteredSvg(): SkiaFilteredSvgComponent | undefined {
  return renderer
}
