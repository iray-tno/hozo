// The author-facing namespace and the compiler ABI share one owner.
// `react-native-svg` already uses SVG's vocabulary, so the adapter is
// naming, navigation and raster-unit adaptation rather than another renderer.
//
// The Skia filter renderer is not imported here but registered by the entry
// (`skia-registry.native.ts`), so a file that only draws reaches none of it.

import {
  type ComponentProps,
  forwardRef,
  type JSXElementConstructor,
  type RefAttributes,
} from 'react'
import { Platform } from 'react-native'
import * as NativeSvg from 'react-native-svg'
import { AndroidDropShadow, AndroidGaussianBlur, AndroidSvg } from './blur.native.tsx'
import {
  createHozoFilterElement,
  type FeComponentTransferFunctionProps,
  type FeComponentTransferProps,
  type FeConvolveMatrixProps,
  type FeDiffuseLightingProps,
  type FeDisplacementMapProps,
  type FeDistantLightProps,
  type FeImageProps,
  type FeMorphologyProps,
  type FePointLightProps,
  type FeSpecularLightingProps,
  type FeSpotLightProps,
  type FeTileProps,
  type FeTurbulenceProps,
  hasHozoSkiaFilter,
} from './filter-elements.ts'
import { skiaFilteredSvg } from './skia-registry.native.ts'
import { SvgLink } from './svg-link.native.tsx'

type PropsOf<T> = T extends JSXElementConstructor<infer Props> ? Props : never
type WithClassName<T extends JSXElementConstructor<never>> = T &
  JSXElementConstructor<PropsOf<T> & { className?: string }>

// A platform choice must expose one JSX signature, not a union of a class
// constructor and a forwardRef call signature. Both forward the same ref.
type AdaptedElement<Props, Instance> = JSXElementConstructor<
  Props & { className?: string } & RefAttributes<Instance>
>

// className is compile-time input: Hozo consumes it before these components
// render. Keep upstream identities except the Android raster adapters, while
// making that authoring prop visible to TypeScript.
function withClassName<T extends JSXElementConstructor<never>>(component: T): WithClassName<T> {
  return component as WithClassName<T>
}

export const Circle = withClassName(NativeSvg.Circle)
export const ClipPath = withClassName(NativeSvg.ClipPath)
export const Defs = withClassName(NativeSvg.Defs)
export const Ellipse = withClassName(NativeSvg.Ellipse)
export const ForeignObject = withClassName(NativeSvg.ForeignObject)
export const G = withClassName(NativeSvg.G)
export const Line = withClassName(NativeSvg.Line)
export const LinearGradient = withClassName(NativeSvg.LinearGradient)
export const Marker = withClassName(NativeSvg.Marker)
export const Mask = withClassName(NativeSvg.Mask)
export const Path = withClassName(NativeSvg.Path)
export const Pattern = withClassName(NativeSvg.Pattern)
export const Polygon = withClassName(NativeSvg.Polygon)
export const Polyline = withClassName(NativeSvg.Polyline)
export const RadialGradient = withClassName(NativeSvg.RadialGradient)
export const Rect = withClassName(NativeSvg.Rect)
export const Stop = withClassName(NativeSvg.Stop)
export const SvgImage = withClassName(NativeSvg.Image)
export const SvgSymbol = withClassName(NativeSvg.Symbol)
export const SvgText = withClassName(NativeSvg.Text)
export const TextPath = withClassName(NativeSvg.TextPath)
export const TSpan = withClassName(NativeSvg.TSpan)
export const Use = withClassName(NativeSvg.Use)
export const Filter = withClassName(NativeSvg.Filter)
export const FeColorMatrix = withClassName(NativeSvg.FeColorMatrix)
export const FeGaussianBlur: AdaptedElement<
  ComponentProps<typeof NativeSvg.FeGaussianBlur>,
  NativeSvg.FeGaussianBlur
> = Platform.OS === 'android'
  ? withClassName(AndroidGaussianBlur)
  : withClassName(NativeSvg.FeGaussianBlur)
export const FeBlend = withClassName(NativeSvg.FeBlend)
export const FeComposite = withClassName(NativeSvg.FeComposite)
export const FeDropShadow: AdaptedElement<
  ComponentProps<typeof NativeSvg.FeDropShadow>,
  NativeSvg.FeDropShadow
> = Platform.OS === 'android'
  ? withClassName(AndroidDropShadow)
  : withClassName(NativeSvg.FeDropShadow)
export const FeFlood = withClassName(NativeSvg.FeFlood)
export const FeMerge = withClassName(NativeSvg.FeMerge)
export const FeMergeNode = withClassName(NativeSvg.FeMergeNode)
export const FeOffset = withClassName(NativeSvg.FeOffset)
export const FeComponentTransfer =
  createHozoFilterElement<FeComponentTransferProps>('FeComponentTransfer')
export const FeConvolveMatrix = createHozoFilterElement<FeConvolveMatrixProps>('FeConvolveMatrix')
export const FeDiffuseLighting =
  createHozoFilterElement<FeDiffuseLightingProps>('FeDiffuseLighting')
export const FeDisplacementMap =
  createHozoFilterElement<FeDisplacementMapProps>('FeDisplacementMap')
export const FeDistantLight = createHozoFilterElement<FeDistantLightProps>('FeDistantLight')
export const FeFuncA = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncA')
export const FeFuncB = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncB')
export const FeFuncG = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncG')
export const FeFuncR = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncR')
export const FeImage = createHozoFilterElement<FeImageProps>('FeImage')
export const FeMorphology = createHozoFilterElement<FeMorphologyProps>('FeMorphology')
export const FePointLight = createHozoFilterElement<FePointLightProps>('FePointLight')
export const FeSpecularLighting =
  createHozoFilterElement<FeSpecularLightingProps>('FeSpecularLighting')
export const FeSpotLight = createHozoFilterElement<FeSpotLightProps>('FeSpotLight')
export const FeTile = createHozoFilterElement<FeTileProps>('FeTile')
export const FeTurbulence = createHozoFilterElement<FeTurbulenceProps>('FeTurbulence')
const SvgRootImpl = forwardRef<NativeSvg.Svg, NativeSvg.SvgProps & { className?: string }>(
  (props, ref) => {
    if (hasHozoSkiaFilter(props.children)) {
      const Filtered = skiaFilteredSvg()
      if (Filtered) return <Filtered {...props} ref={ref} />
      warnUnregistered()
    }
    return Platform.OS === 'android' ? (
      <AndroidSvg {...props} ref={ref} />
    ) : (
      <NativeSvg.Svg {...props} ref={ref} />
    )
  },
)
SvgRootImpl.displayName = 'HozoSvg'

let warned = false
function warnUnregistered() {
  if (warned) return
  warned = true
  console.warn(
    "[hozo] This Svg has a filter element that is drawn with Skia, and the Skia renderer was not loaded, so the filter is not applied. Import the filter element from '@hozo/svg' in the file that uses it, or import '@hozo/svg' once anywhere in the app.",
  )
}
const SvgRoot: AdaptedElement<NativeSvg.SvgProps, NativeSvg.Svg> = SvgRootImpl

export type { SvgLinkProps } from './svg-link.native.tsx'
/**
 * The root's props, under the name the Web entry gives them. React Native's
 * `Svg` already takes `accessibilityLabel` as a view prop, so this is
 * upstream's own type plus the compile-time `className`.
 */
export type SvgRootProps = NativeSvg.SvgProps & { className?: string }
export { SvgLink }

/** The SVG root and its platform-neutral element namespace. */
export const Svg = Object.assign(SvgRoot, {
  Link: SvgLink,
  G,
  Rect,
  Circle,
  Ellipse,
  Line,
  Path,
  Polygon,
  Polyline,
  Text: SvgText,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  ClipPath,
  Use,
  TSpan,
  TextPath,
  ForeignObject,
  Marker,
  Mask,
  Pattern,
  Symbol: SvgSymbol,
  Image: SvgImage,
  Filter,
  FeBlend,
  FeColorMatrix,
  FeComponentTransfer,
  FeComposite,
  FeConvolveMatrix,
  FeDiffuseLighting,
  FeDisplacementMap,
  FeDistantLight,
  FeDropShadow,
  FeFlood,
  FeFuncA,
  FeFuncB,
  FeFuncG,
  FeFuncR,
  FeGaussianBlur,
  FeImage,
  FeMerge,
  FeMergeNode,
  FeMorphology,
  FeOffset,
  FePointLight,
  FeSpecularLighting,
  FeSpotLight,
  FeTile,
  FeTurbulence,
})
