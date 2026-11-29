// SVG, as a namespace.
//
// One import for fourteen elements, and a namespace rather than a prefix
// because of a collision that is real in both directions: `Text` is an SVG
// element and it is also a Hozo primitive, and `SvgText` is a name neither
// the specification nor `react-native-svg` uses. `<Svg.Text>` keeps SVG's
// own vocabulary intact and keeps it out of everyone else's.
//
// These are the fallback path, not the compiled one. The compiler lowers
// `<Svg.Rect className="fill-blue-500" />` straight to `<rect class="…">`
// with the fill in a scoped rule; what runs here is what happens when it
// could not -- inside an expression it does not read, or in a project that
// has not added the compiler yet. So they are plain elements with the
// props passed through, which is all an SVG element is on this platform.
//
// The className reaches the element unchanged and the project-wide
// candidate stylesheet supplies its CSS, which is the same arrangement
// every other primitive in this package has.

import { Children, Fragment, isValidElement, type ReactNode, type SVGProps } from 'react'
import { SvgLink } from './svg-link.ts'

export { SvgLink, type SvgLinkProps } from './svg-link.ts'

type Passthrough<T> = SVGProps<T> & { children?: ReactNode }

/** This package's own element components, which a name check can see into. */
const SVG_ELEMENTS = new WeakSet<object>()

function element<T>(tag: string) {
  const Component = (props: Passthrough<T>) => {
    const { children, ...rest } = props
    // `createElement` with a string tag, so the intrinsic element does the
    // work. Typing it here rather than writing fourteen components is what
    // keeps this file from being fourteen copies of one line.
    return (
      <Tag tag={tag} rest={rest}>
        {children}
      </Tag>
    )
  }
  Component.displayName = tag
  SVG_ELEMENTS.add(Component)
  return Component
}

function Tag({
  tag,
  rest,
  children,
}: {
  tag: string
  rest: Record<string, unknown>
  children?: ReactNode
}) {
  const Element = tag as 'svg'
  return <Element {...(rest as SVGProps<SVGSVGElement>)}>{children}</Element>
}

export interface SvgRootProps extends Passthrough<SVGSVGElement> {
  /**
   * Names the drawing: an image with this name, as the compiled `<svg>` is.
   *
   * The compiler lowers it to `role="img"` and `aria-label`, and React
   * Native's `Svg` takes it as a view prop. This fallback passed it through
   * as an attribute no browser reads, and its type -- plain `SVGProps` --
   * refused it, so the name every example writes was a type error and, when
   * forced, did nothing uncompiled.
   */
  accessibilityLabel?: string
}

/**
 * Whether a named drawing holds something a reader must still reach.
 *
 * The compiler's rule (`has_exposable_content` in `hozo_ir`), at run time:
 * `img` makes its children presentational, so a drawing with words in it,
 * a pressable shape, or anything it cannot see into is a `group` instead,
 * which names it and leaves its children exposed.
 */
function hasExposableContent(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (typeof child === 'string' || typeof child === 'number') return String(child).trim() !== ''
    if (!isValidElement(child)) return false
    const props = child.props as {
      children?: ReactNode
      onClick?: unknown
      onPress?: unknown
      href?: unknown
    }
    if (child.type === SvgText || props.onClick || props.onPress || props.href) return true
    if (child.type === Fragment || SVG_ELEMENTS.has(child.type as object)) {
      return hasExposableContent(props.children)
    }
    // A component this cannot see into. Unknown is not "nothing".
    return true
  })
}

function Root({ accessibilityLabel, children, ...rest }: SvgRootProps) {
  // Before the author's own props, so an explicit `role` or `aria-label`
  // still wins, as a passthrough does on the compiled path.
  const named =
    accessibilityLabel === undefined
      ? undefined
      : {
          role: hasExposableContent(children) ? 'group' : 'img',
          'aria-label': accessibilityLabel,
        }
  return (
    <svg {...named} {...(rest as SVGProps<SVGSVGElement>)}>
      {children}
    </svg>
  )
}
Root.displayName = 'svg'

// Named exports are the compiler ABI. Native lowering imports these names
// directly; the namespace below is the author-facing API.
export const G = element<SVGGElement>('g')
export const Rect = element<SVGRectElement>('rect')
export const Circle = element<SVGCircleElement>('circle')
export const Ellipse = element<SVGEllipseElement>('ellipse')
export const Line = element<SVGLineElement>('line')
export const Path = element<SVGPathElement>('path')
export const Polygon = element<SVGPolygonElement>('polygon')
export const Polyline = element<SVGPolylineElement>('polyline')
export const SvgText = element<SVGTextElement>('text')
export const Defs = element<SVGDefsElement>('defs')
export const LinearGradient = element<SVGLinearGradientElement>('linearGradient')
export const RadialGradient = element<SVGRadialGradientElement>('radialGradient')
export const Stop = element<SVGStopElement>('stop')
export const ClipPath = element<SVGClipPathElement>('clipPath')
export const Use = element<SVGUseElement>('use')
export const TSpan = element<SVGTSpanElement>('tspan')
export const TextPath = element<SVGTextPathElement>('textPath')
export const ForeignObject = element<SVGForeignObjectElement>('foreignObject')
export const Marker = element<SVGMarkerElement>('marker')
export const Mask = element<SVGMaskElement>('mask')
export const Pattern = element<SVGPatternElement>('pattern')
export const SvgSymbol = element<SVGSymbolElement>('symbol')
export const SvgImage = element<SVGImageElement>('image')
export const Filter = element<SVGFilterElement>('filter')
export const FeBlend = element<SVGFEBlendElement>('feBlend')
export const FeColorMatrix = element<SVGFEColorMatrixElement>('feColorMatrix')
export const FeComponentTransfer = element<SVGFEComponentTransferElement>('feComponentTransfer')
export const FeComposite = element<SVGFECompositeElement>('feComposite')
export const FeConvolveMatrix = element<SVGFEConvolveMatrixElement>('feConvolveMatrix')
export const FeDiffuseLighting = element<SVGFEDiffuseLightingElement>('feDiffuseLighting')
export const FeDisplacementMap = element<SVGFEDisplacementMapElement>('feDisplacementMap')
export const FeDistantLight = element<SVGFEDistantLightElement>('feDistantLight')
export const FeDropShadow = element<SVGFEDropShadowElement>('feDropShadow')
export const FeFlood = element<SVGFEFloodElement>('feFlood')
export const FeFuncA = element<SVGFEFuncAElement>('feFuncA')
export const FeFuncB = element<SVGFEFuncBElement>('feFuncB')
export const FeFuncG = element<SVGFEFuncGElement>('feFuncG')
export const FeFuncR = element<SVGFEFuncRElement>('feFuncR')
export const FeGaussianBlur = element<SVGFEGaussianBlurElement>('feGaussianBlur')
export const FeImage = element<SVGFEImageElement>('feImage')
export const FeMerge = element<SVGFEMergeElement>('feMerge')
export const FeMergeNode = element<SVGFEMergeNodeElement>('feMergeNode')
export const FeMorphology = element<SVGFEMorphologyElement>('feMorphology')
export const FeOffset = element<SVGFEOffsetElement>('feOffset')
export const FePointLight = element<SVGFEPointLightElement>('fePointLight')
export const FeSpecularLighting = element<SVGFESpecularLightingElement>('feSpecularLighting')
export const FeSpotLight = element<SVGFESpotLightElement>('feSpotLight')
export const FeTile = element<SVGFETileElement>('feTile')
export const FeTurbulence = element<SVGFETurbulenceElement>('feTurbulence')

/**
 * The SVG root, and the namespace its elements live under.
 *
 * ```tsx
 * <Svg viewBox="0 0 100 50" className="w-full">
 *   <Svg.Rect className="fill-blue-500" width={40} height={50} />
 * </Svg>
 * ```
 */
export const Svg = Object.assign(Root, {
  /** A destination-bearing group: an SVG anchor on Web and a pressable group on Native. */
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
  // camelCase, and not because of a style preference: `linearGradient`
  // lowercased is an element that parses and never renders.
  LinearGradient,
  RadialGradient,
  Stop,
  ClipPath,
  Use,
  // A run inside a `Text`, which is how a label gets a second line:
  // SVG has no wrapping of its own.
  TSpan,
  // camelCase for the same reason `linearGradient` is, and the reason
  // is worth repeating because it is silent: lowercased, these parse
  // and never render.
  TextPath,
  ForeignObject,
  Marker,
  Mask,
  Pattern,
  Symbol: SvgSymbol,
  // `Svg.Image` and not `Image`: this package exports a primitive of
  // that name, and the namespace is what keeps the two from arguing.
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
export { Icon, type IconNode, type IconProps } from './icon.tsx'
