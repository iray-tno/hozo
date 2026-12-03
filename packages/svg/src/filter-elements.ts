import { Children, isValidElement, type ReactNode } from 'react'

export type SvgNumberProp = number | string
export type SvgNumberArrayProp = number | string | readonly number[]
export type SvgChannelSelector = 'R' | 'G' | 'B' | 'A'
export type SvgEdgeMode = 'duplicate' | 'wrap' | 'none'
export type SvgTransferFunctionType = 'identity' | 'table' | 'discrete' | 'linear' | 'gamma'

export interface SvgFilterPrimitiveCommonProps {
  className?: string
  x?: SvgNumberProp
  y?: SvgNumberProp
  width?: SvgNumberProp
  height?: SvgNumberProp
  result?: string
  colorInterpolationFilters?: 'auto' | 'sRGB' | 'linearRGB'
}

export interface FeComponentTransferProps extends SvgFilterPrimitiveCommonProps {
  in?: string
  children?: ReactNode
}

export interface FeComponentTransferFunctionProps {
  className?: string
  type: SvgTransferFunctionType
  tableValues?: SvgNumberArrayProp
  slope?: SvgNumberProp
  intercept?: SvgNumberProp
  amplitude?: SvgNumberProp
  exponent?: SvgNumberProp
  offset?: SvgNumberProp
}

export interface FeConvolveMatrixProps extends SvgFilterPrimitiveCommonProps {
  in?: string
  order?: SvgNumberArrayProp
  kernelMatrix?: SvgNumberArrayProp
  divisor?: SvgNumberProp
  bias?: SvgNumberProp
  targetX?: SvgNumberProp
  targetY?: SvgNumberProp
  edgeMode?: SvgEdgeMode
  kernelUnitLength?: SvgNumberArrayProp
  preserveAlpha?: boolean | 'true' | 'false'
}

export interface FeDiffuseLightingProps extends SvgFilterPrimitiveCommonProps {
  in?: string
  surfaceScale?: SvgNumberProp
  diffuseConstant?: SvgNumberProp
  kernelUnitLength?: SvgNumberArrayProp
  lightingColor?: string
  children?: ReactNode
}

export interface FeSpecularLightingProps extends SvgFilterPrimitiveCommonProps {
  in?: string
  surfaceScale?: SvgNumberProp
  specularConstant?: SvgNumberProp
  specularExponent?: SvgNumberProp
  kernelUnitLength?: SvgNumberArrayProp
  lightingColor?: string
  children?: ReactNode
}

export interface FeDistantLightProps {
  className?: string
  azimuth?: SvgNumberProp
  elevation?: SvgNumberProp
}

export interface FePointLightProps {
  className?: string
  x?: SvgNumberProp
  y?: SvgNumberProp
  z?: SvgNumberProp
}

export interface FeSpotLightProps {
  className?: string
  x?: SvgNumberProp
  y?: SvgNumberProp
  z?: SvgNumberProp
  pointsAtX?: SvgNumberProp
  pointsAtY?: SvgNumberProp
  pointsAtZ?: SvgNumberProp
  specularExponent?: SvgNumberProp
  limitingConeAngle?: SvgNumberProp
}

export interface FeDisplacementMapProps extends SvgFilterPrimitiveCommonProps {
  in?: string
  in2?: string
  scale?: SvgNumberProp
  xChannelSelector?: SvgChannelSelector
  yChannelSelector?: SvgChannelSelector
}

export interface FeImageProps extends SvgFilterPrimitiveCommonProps {
  href?: string
  xlinkHref?: string
  preserveAspectRatio?: string
  crossOrigin?: 'anonymous' | 'use-credentials' | ''
}

export interface FeMorphologyProps extends SvgFilterPrimitiveCommonProps {
  in?: string
  operator?: 'erode' | 'dilate'
  radius?: SvgNumberArrayProp
}

export interface FeTileProps extends SvgFilterPrimitiveCommonProps {
  in?: string
}

export interface FeTurbulenceProps extends SvgFilterPrimitiveCommonProps {
  baseFrequency?: SvgNumberArrayProp
  numOctaves?: SvgNumberProp
  seed?: SvgNumberProp
  stitchTiles?: 'stitch' | 'noStitch'
  type?: 'fractalNoise' | 'turbulence'
}

/**
 * The 16 W3C SVG filter elements that `react-native-svg` currently leaves as
 * `warnUnimplementedFilter()` stubs and Hozo implements via its own Native
 * Skia filter engine.
 */
export type HozoSkiaFilterName =
  | 'FeComponentTransfer'
  | 'FeConvolveMatrix'
  | 'FeDiffuseLighting'
  | 'FeDisplacementMap'
  | 'FeDistantLight'
  | 'FeFuncA'
  | 'FeFuncB'
  | 'FeFuncG'
  | 'FeFuncR'
  | 'FeImage'
  | 'FeMorphology'
  | 'FePointLight'
  | 'FeSpecularLighting'
  | 'FeSpotLight'
  | 'FeTile'
  | 'FeTurbulence'

export const HOZO_SKIA_FILTER_NAMES: readonly HozoSkiaFilterName[] = [
  'FeComponentTransfer',
  'FeConvolveMatrix',
  'FeDiffuseLighting',
  'FeDisplacementMap',
  'FeDistantLight',
  'FeFuncA',
  'FeFuncB',
  'FeFuncG',
  'FeFuncR',
  'FeImage',
  'FeMorphology',
  'FePointLight',
  'FeSpecularLighting',
  'FeSpotLight',
  'FeTile',
  'FeTurbulence',
]

export const HOZO_SKIA_FILTER_SYMBOL: unique symbol = Symbol.for('@hozo/svg.skiaFilter')

export type HozoFilterDescriptorComponent<P> = ((props: P) => null) & {
  displayName: HozoSkiaFilterName
  readonly [HOZO_SKIA_FILTER_SYMBOL]: HozoSkiaFilterName
}

/**
 * Declarative filter descriptor rendered on Native.
 *
 * Unlike `react-native-svg`'s stubs, these never call `warnUnimplementedFilter()`;
 * Hozo's Native `<Svg>` root reads them directly into its Skia filter graph.
 */
export function createHozoFilterElement<P>(
  name: HozoSkiaFilterName,
): HozoFilterDescriptorComponent<P> {
  const Component = ((_props: P) => null) as HozoFilterDescriptorComponent<P>
  Component.displayName = name
  Object.defineProperty(Component, HOZO_SKIA_FILTER_SYMBOL, {
    value: name,
    enumerable: false,
  })
  return Component
}

export function hozoSkiaFilterNameOf(type: unknown): HozoSkiaFilterName | undefined {
  if (typeof type !== 'function' && (typeof type !== 'object' || type === null)) return undefined
  const record = type as { [HOZO_SKIA_FILTER_SYMBOL]?: unknown }
  const value = record[HOZO_SKIA_FILTER_SYMBOL]
  return typeof value === 'string' ? (value as HozoSkiaFilterName) : undefined
}

/**
 * Returns `true` when an `<Svg>` tree contains any of Hozo's 16 self-implemented
 * extended SVG filter elements, so Native `<Svg>` engages the Skia filter
 * renderer only where needed and keeps ordinary SVGs on `react-native-svg`.
 */
export function hasHozoSkiaFilter(children: ReactNode): boolean {
  let found = false
  const visit = (nodes: ReactNode) => {
    if (found) return
    Children.forEach(nodes, (child) => {
      if (found || !isValidElement(child)) return
      if (hozoSkiaFilterNameOf(child.type) !== undefined) {
        found = true
        return
      }
      const props = child.props as { children?: ReactNode }
      if (props.children !== undefined) visit(props.children)
    })
  }
  visit(children)
  return found
}
