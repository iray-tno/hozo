import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react'
import {
  type FeComponentTransferFunctionProps,
  type HozoSkiaFilterName,
  hozoSkiaFilterNameOf,
  type SvgChannelSelector,
  type SvgEdgeMode,
  type SvgNumberArrayProp,
  type SvgNumberProp,
} from './filter-elements.ts'

export interface SvgFilterRect {
  x?: SvgNumberProp
  y?: SvgNumberProp
  width?: SvgNumberProp
  height?: SvgNumberProp
}

export interface ParsedTransferFunc {
  channel: 'R' | 'G' | 'B' | 'A'
  type: FeComponentTransferFunctionProps['type']
  tableValues: number[]
  slope: number
  intercept: number
  amplitude: number
  exponent: number
  offset: number
}

export type ParsedLightSource =
  | { kind: 'distant'; azimuth: number; elevation: number }
  | { kind: 'point'; x: number; y: number; z: number }
  | {
      kind: 'spot'
      x: number
      y: number
      z: number
      pointsAtX: number
      pointsAtY: number
      pointsAtZ: number
      specularExponent: number
      limitingConeAngle?: number
    }

export interface ParsedFilterPrimitiveBase extends SvgFilterRect {
  result?: string
  colorInterpolationFilters?: 'auto' | 'sRGB' | 'linearRGB'
}

export type ParsedFilterPrimitive =
  | (ParsedFilterPrimitiveBase & { kind: 'FeBlend'; in?: string; in2?: string; mode: string })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeColorMatrix'
      in?: string
      type: 'matrix' | 'saturate' | 'hueRotate' | 'luminanceToAlpha'
      values: number[]
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeComponentTransfer'
      in?: string
      funcs: ParsedTransferFunc[]
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeComposite'
      in?: string
      in2?: string
      operator: 'over' | 'in' | 'out' | 'atop' | 'xor' | 'lighter' | 'arithmetic'
      k1: number
      k2: number
      k3: number
      k4: number
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeConvolveMatrix'
      in?: string
      order: readonly [number, number]
      kernelMatrix: number[]
      divisor?: number
      bias: number
      targetX?: number
      targetY?: number
      edgeMode: SvgEdgeMode
      preserveAlpha: boolean
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeDiffuseLighting'
      in?: string
      surfaceScale: number
      diffuseConstant: number
      lightingColor: string
      light?: ParsedLightSource
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeDisplacementMap'
      in?: string
      in2?: string
      scale: number
      xChannelSelector: SvgChannelSelector
      yChannelSelector: SvgChannelSelector
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeDropShadow'
      in?: string
      dx: number
      dy: number
      stdDeviation: readonly [number, number]
      floodColor: string
      floodOpacity: number
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeFlood'
      floodColor: string
      floodOpacity: number
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeGaussianBlur'
      in?: string
      stdDeviation: readonly [number, number]
      edgeMode: SvgEdgeMode
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeImage'
      href: string
      preserveAspectRatio: string
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeMerge'
      nodes: Array<{ in?: string }>
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeMorphology'
      in?: string
      operator: 'erode' | 'dilate'
      radius: readonly [number, number]
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeOffset'
      in?: string
      dx: number
      dy: number
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeSpecularLighting'
      in?: string
      surfaceScale: number
      specularConstant: number
      specularExponent: number
      lightingColor: string
      light?: ParsedLightSource
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeTile'
      in?: string
    })
  | (ParsedFilterPrimitiveBase & {
      kind: 'FeTurbulence'
      type: 'fractalNoise' | 'turbulence'
      baseFrequency: readonly [number, number]
      numOctaves: number
      seed: number
      stitchTiles: 'stitch' | 'noStitch'
    })

export interface ParsedFilterDef extends SvgFilterRect {
  id: string
  filterUnits: 'objectBoundingBox' | 'userSpaceOnUse'
  primitiveUnits: 'userSpaceOnUse' | 'objectBoundingBox'
  colorInterpolationFilters?: 'auto' | 'sRGB' | 'linearRGB'
  primitives: ParsedFilterPrimitive[]
}

export type SvgPaintLayer =
  | { kind: 'unfiltered'; svgXml: string }
  | { kind: 'filtered'; filterId: string; svgXml: string }

export interface SvgFilterScene {
  width: number
  height: number
  viewBox?: readonly [x: number, y: number, width: number, height: number]
  preserveAspectRatio?: string
  filters: Map<string, ParsedFilterDef>
  imageHrefs: string[]
  layers: SvgPaintLayer[]
}

const KNOWN_SVG_TAG_BY_NAME: Readonly<Record<string, string>> = {
  Svg: 'svg',
  G: 'g',
  Rect: 'rect',
  Circle: 'circle',
  Ellipse: 'ellipse',
  Line: 'line',
  Path: 'path',
  Polygon: 'polygon',
  Polyline: 'polyline',
  Text: 'text',
  SvgText: 'text',
  TSpan: 'tspan',
  TextPath: 'textPath',
  Defs: 'defs',
  LinearGradient: 'linearGradient',
  RadialGradient: 'radialGradient',
  Stop: 'stop',
  ClipPath: 'clipPath',
  Use: 'use',
  Marker: 'marker',
  Mask: 'mask',
  Pattern: 'pattern',
  Symbol: 'symbol',
  SvgSymbol: 'symbol',
  Image: 'image',
  SvgImage: 'image',
  ForeignObject: 'foreignObject',
  Filter: 'filter',
  FeBlend: 'feBlend',
  FeColorMatrix: 'feColorMatrix',
  FeComponentTransfer: 'feComponentTransfer',
  FeComposite: 'feComposite',
  FeConvolveMatrix: 'feConvolveMatrix',
  FeDiffuseLighting: 'feDiffuseLighting',
  FeDisplacementMap: 'feDisplacementMap',
  FeDistantLight: 'feDistantLight',
  FeDropShadow: 'feDropShadow',
  FeFlood: 'feFlood',
  FeFuncA: 'feFuncA',
  FeFuncB: 'feFuncB',
  FeFuncG: 'feFuncG',
  FeFuncR: 'feFuncR',
  FeGaussianBlur: 'feGaussianBlur',
  FeImage: 'feImage',
  FeMerge: 'feMerge',
  FeMergeNode: 'feMergeNode',
  FeMorphology: 'feMorphology',
  FeOffset: 'feOffset',
  FePointLight: 'fePointLight',
  FeSpecularLighting: 'feSpecularLighting',
  FeSpotLight: 'feSpotLight',
  FeTile: 'feTile',
  FeTurbulence: 'feTurbulence',
}

const SVG_CAMEL_ATTRS = new Set([
  'viewBox',
  'preserveAspectRatio',
  'gradientUnits',
  'gradientTransform',
  'spreadMethod',
  'clipPathUnits',
  'maskUnits',
  'maskContentUnits',
  'patternUnits',
  'patternContentUnits',
  'patternTransform',
  'markerWidth',
  'markerHeight',
  'markerUnits',
  'refX',
  'refY',
  'startOffset',
  'textLength',
  'lengthAdjust',
  'pathLength',
  'stdDeviation',
])

const NON_XML_PROPS = new Set([
  'children',
  'key',
  'ref',
  'className',
  'style',
  'onPress',
  'onPressIn',
  'onPressOut',
  'onLongPress',
  'onLayout',
  'accessibilityLabel',
  'accessible',
  'testID',
])

export function parseSvgNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.trim())
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

export function parseSvgNumberList(value: SvgNumberArrayProp | undefined): number[] {
  if (value === undefined) return []
  if (typeof value === 'number') return Number.isFinite(value) ? [value] : []
  if (Array.isArray(value))
    return value.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  if (typeof value !== 'string') return []
  return value
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((part) => Number.parseFloat(part))
    .filter((n) => Number.isFinite(n))
}

export function parseSvgPair(
  value: SvgNumberArrayProp | undefined,
  defaultX: number,
  defaultY = defaultX,
): readonly [number, number] {
  const list = parseSvgNumberList(value)
  if (list.length === 0) return [defaultX, defaultY]
  if (list.length === 1) return [list[0]!, list[0]!]
  return [list[0]!, list[1]!]
}

export function parseViewBox(
  viewBox: unknown,
): readonly [x: number, y: number, width: number, height: number] | undefined {
  if (typeof viewBox !== 'string') return undefined
  const nums = parseSvgNumberList(viewBox)
  if (nums.length !== 4 || nums[2]! <= 0 || nums[3]! <= 0) return undefined
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!]
}

export function parseFilterUrlId(filterProp: unknown): string | undefined {
  if (typeof filterProp !== 'string') return undefined
  const match = filterProp.trim().match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)$/)
  return match?.[1]
}

function svgElementKey(type: unknown): string | undefined {
  const hozoName = hozoSkiaFilterNameOf(type)
  if (hozoName) return hozoName
  if (typeof type === 'string') {
    if (type in KNOWN_SVG_TAG_BY_NAME) return type
    for (const [key, tag] of Object.entries(KNOWN_SVG_TAG_BY_NAME)) {
      if (tag === type) return key
    }
    return type
  }
  if (typeof type === 'function' || (typeof type === 'object' && type !== null)) {
    const named = type as { displayName?: unknown; name?: unknown }
    if (typeof named.displayName === 'string') {
      const display = named.displayName
      if (display === 'HozoAndroidGaussianBlur') return 'FeGaussianBlur'
      if (display === 'HozoAndroidDropShadow') return 'FeDropShadow'
      if (display === 'HozoAndroidSvg') return 'Svg'
      if (display in KNOWN_SVG_TAG_BY_NAME) return display
      for (const [key, tag] of Object.entries(KNOWN_SVG_TAG_BY_NAME)) {
        if (tag === display) return key
      }
    }
    if (typeof named.name === 'string' && named.name in KNOWN_SVG_TAG_BY_NAME) {
      return named.name
    }
  }
  return undefined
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

function commonPrimitiveFields(props: Record<string, unknown>): ParsedFilterPrimitiveBase {
  const base: ParsedFilterPrimitiveBase = {}
  if (props.x !== undefined) base.x = props.x as SvgNumberProp
  if (props.y !== undefined) base.y = props.y as SvgNumberProp
  if (props.width !== undefined) base.width = props.width as SvgNumberProp
  if (props.height !== undefined) base.height = props.height as SvgNumberProp
  if (typeof props.result === 'string' && props.result.length > 0) base.result = props.result
  if (
    props.colorInterpolationFilters === 'auto' ||
    props.colorInterpolationFilters === 'sRGB' ||
    props.colorInterpolationFilters === 'linearRGB'
  ) {
    base.colorInterpolationFilters = props.colorInterpolationFilters
  }
  return base
}

function parseChannelSelector(value: unknown): SvgChannelSelector {
  return value === 'R' || value === 'G' || value === 'B' || value === 'A' ? value : 'A'
}

function parseEdgeMode(value: unknown, fallback: SvgEdgeMode): SvgEdgeMode {
  return value === 'duplicate' || value === 'wrap' || value === 'none' ? value : fallback
}

function parseTransferFunc(
  channel: 'R' | 'G' | 'B' | 'A',
  props: Record<string, unknown>,
): ParsedTransferFunc {
  const type =
    props.type === 'identity' ||
    props.type === 'table' ||
    props.type === 'discrete' ||
    props.type === 'linear' ||
    props.type === 'gamma'
      ? props.type
      : 'identity'
  return {
    channel,
    type,
    tableValues: parseSvgNumberList(props.tableValues as SvgNumberArrayProp | undefined),
    slope: parseSvgNumber(props.slope, 1),
    intercept: parseSvgNumber(props.intercept, 0),
    amplitude: parseSvgNumber(props.amplitude, 1),
    exponent: parseSvgNumber(props.exponent, 1),
    offset: parseSvgNumber(props.offset, 0),
  }
}

function parseLightChild(children: ReactNode): ParsedLightSource | undefined {
  let light: ParsedLightSource | undefined
  Children.forEach(children, (child) => {
    if (light || !isValidElement(child)) return
    const key = svgElementKey(child.type)
    const props = child.props as Record<string, unknown>
    if (key === 'FeDistantLight') {
      light = {
        kind: 'distant',
        azimuth: parseSvgNumber(props.azimuth, 0),
        elevation: parseSvgNumber(props.elevation, 0),
      }
    } else if (key === 'FePointLight') {
      light = {
        kind: 'point',
        x: parseSvgNumber(props.x, 0),
        y: parseSvgNumber(props.y, 0),
        z: parseSvgNumber(props.z, 0),
      }
    } else if (key === 'FeSpotLight') {
      light = {
        kind: 'spot',
        x: parseSvgNumber(props.x, 0),
        y: parseSvgNumber(props.y, 0),
        z: parseSvgNumber(props.z, 0),
        pointsAtX: parseSvgNumber(props.pointsAtX, 0),
        pointsAtY: parseSvgNumber(props.pointsAtY, 0),
        pointsAtZ: parseSvgNumber(props.pointsAtZ, 0),
        specularExponent: parseSvgNumber(props.specularExponent, 1),
        limitingConeAngle:
          props.limitingConeAngle !== undefined
            ? parseSvgNumber(props.limitingConeAngle, 180)
            : undefined,
      }
    }
  })
  return light
}

function parseFilterPrimitive(
  element: ReactElement,
  imageHrefs: Set<string>,
): ParsedFilterPrimitive | undefined {
  const key = svgElementKey(element.type)
  if (!key) return undefined
  const props = element.props as Record<string, unknown>
  const common = commonPrimitiveFields(props)
  const input = typeof props.in === 'string' ? props.in : undefined
  const input2 = typeof props.in2 === 'string' ? props.in2 : undefined

  switch (key) {
    case 'FeBlend':
      return {
        ...common,
        kind: 'FeBlend',
        in: input,
        in2: input2,
        mode: typeof props.mode === 'string' ? props.mode : 'normal',
      }
    case 'FeColorMatrix': {
      const type =
        props.type === 'saturate' || props.type === 'hueRotate' || props.type === 'luminanceToAlpha'
          ? props.type
          : 'matrix'
      return {
        ...common,
        kind: 'FeColorMatrix',
        in: input,
        type,
        values: parseSvgNumberList(props.values as SvgNumberArrayProp | undefined),
      }
    }
    case 'FeComponentTransfer': {
      const funcs: ParsedTransferFunc[] = []
      Children.forEach(props.children as ReactNode, (child) => {
        if (!isValidElement(child)) return
        const childKey = svgElementKey(child.type)
        if (
          childKey === 'FeFuncR' ||
          childKey === 'FeFuncG' ||
          childKey === 'FeFuncB' ||
          childKey === 'FeFuncA'
        ) {
          funcs.push(
            parseTransferFunc(
              childKey.slice(-1) as 'R' | 'G' | 'B' | 'A',
              child.props as Record<string, unknown>,
            ),
          )
        }
      })
      return { ...common, kind: 'FeComponentTransfer', in: input, funcs }
    }
    case 'FeComposite': {
      const operator =
        props.operator === 'in' ||
        props.operator === 'out' ||
        props.operator === 'atop' ||
        props.operator === 'xor' ||
        props.operator === 'lighter' ||
        props.operator === 'arithmetic'
          ? props.operator
          : 'over'
      return {
        ...common,
        kind: 'FeComposite',
        in: input,
        in2: input2,
        operator,
        k1: parseSvgNumber(props.k1, 0),
        k2: parseSvgNumber(props.k2, 0),
        k3: parseSvgNumber(props.k3, 0),
        k4: parseSvgNumber(props.k4, 0),
      }
    }
    case 'FeConvolveMatrix': {
      const [ox, oy] = parseSvgPair(props.order as SvgNumberArrayProp | undefined, 3, 3)
      const order: readonly [number, number] = [
        Math.max(1, Math.round(ox)),
        Math.max(1, Math.round(oy)),
      ]
      return {
        ...common,
        kind: 'FeConvolveMatrix',
        in: input,
        order,
        kernelMatrix: parseSvgNumberList(props.kernelMatrix as SvgNumberArrayProp | undefined),
        divisor: props.divisor !== undefined ? parseSvgNumber(props.divisor) : undefined,
        bias: parseSvgNumber(props.bias, 0),
        targetX:
          props.targetX !== undefined ? Math.round(parseSvgNumber(props.targetX)) : undefined,
        targetY:
          props.targetY !== undefined ? Math.round(parseSvgNumber(props.targetY)) : undefined,
        edgeMode: parseEdgeMode(props.edgeMode, 'duplicate'),
        preserveAlpha: props.preserveAlpha === true || props.preserveAlpha === 'true',
      }
    }
    case 'FeDiffuseLighting':
      return {
        ...common,
        kind: 'FeDiffuseLighting',
        in: input,
        surfaceScale: parseSvgNumber(props.surfaceScale, 1),
        diffuseConstant: parseSvgNumber(props.diffuseConstant, 1),
        lightingColor: typeof props.lightingColor === 'string' ? props.lightingColor : '#ffffff',
        light: parseLightChild(props.children as ReactNode),
      }
    case 'FeDisplacementMap':
      return {
        ...common,
        kind: 'FeDisplacementMap',
        in: input,
        in2: input2,
        scale: parseSvgNumber(props.scale, 0),
        xChannelSelector: parseChannelSelector(props.xChannelSelector),
        yChannelSelector: parseChannelSelector(props.yChannelSelector),
      }
    case 'FeDropShadow':
      return {
        ...common,
        kind: 'FeDropShadow',
        in: input,
        dx: parseSvgNumber(props.dx, 2),
        dy: parseSvgNumber(props.dy, 2),
        stdDeviation: parseSvgPair(props.stdDeviation as SvgNumberArrayProp | undefined, 2, 2),
        floodColor: typeof props.floodColor === 'string' ? props.floodColor : '#000000',
        floodOpacity: parseSvgNumber(props.floodOpacity, 1),
      }
    case 'FeFlood':
      return {
        ...common,
        kind: 'FeFlood',
        floodColor: typeof props.floodColor === 'string' ? props.floodColor : '#000000',
        floodOpacity: parseSvgNumber(props.floodOpacity, 1),
      }
    case 'FeGaussianBlur':
      return {
        ...common,
        kind: 'FeGaussianBlur',
        in: input,
        stdDeviation: parseSvgPair(props.stdDeviation as SvgNumberArrayProp | undefined, 0, 0),
        edgeMode: parseEdgeMode(props.edgeMode, 'none'),
      }
    case 'FeImage': {
      const href =
        typeof props.href === 'string'
          ? props.href
          : typeof props.xlinkHref === 'string'
            ? props.xlinkHref
            : ''
      if (href) imageHrefs.add(href)
      return {
        ...common,
        kind: 'FeImage',
        href,
        preserveAspectRatio:
          typeof props.preserveAspectRatio === 'string'
            ? props.preserveAspectRatio
            : 'xMidYMid meet',
      }
    }
    case 'FeMerge': {
      const nodes: Array<{ in?: string }> = []
      Children.forEach(props.children as ReactNode, (child) => {
        if (!isValidElement(child)) return
        if (svgElementKey(child.type) === 'FeMergeNode') {
          const childProps = child.props as Record<string, unknown>
          nodes.push({ in: typeof childProps.in === 'string' ? childProps.in : undefined })
        }
      })
      return { ...common, kind: 'FeMerge', nodes }
    }
    case 'FeMorphology': {
      const [rx, ry] = parseSvgPair(props.radius as SvgNumberArrayProp | undefined, 0, 0)
      return {
        ...common,
        kind: 'FeMorphology',
        in: input,
        operator: props.operator === 'dilate' ? 'dilate' : 'erode',
        radius: [Math.max(0, rx), Math.max(0, ry)],
      }
    }
    case 'FeOffset':
      return {
        ...common,
        kind: 'FeOffset',
        in: input,
        dx: parseSvgNumber(props.dx, 0),
        dy: parseSvgNumber(props.dy, 0),
      }
    case 'FeSpecularLighting':
      return {
        ...common,
        kind: 'FeSpecularLighting',
        in: input,
        surfaceScale: parseSvgNumber(props.surfaceScale, 1),
        specularConstant: parseSvgNumber(props.specularConstant, 1),
        specularExponent: parseSvgNumber(props.specularExponent, 1),
        lightingColor: typeof props.lightingColor === 'string' ? props.lightingColor : '#ffffff',
        light: parseLightChild(props.children as ReactNode),
      }
    case 'FeTile':
      return { ...common, kind: 'FeTile', in: input }
    case 'FeTurbulence': {
      const [fx, fy] = parseSvgPair(props.baseFrequency as SvgNumberArrayProp | undefined, 0, 0)
      return {
        ...common,
        kind: 'FeTurbulence',
        type: props.type === 'fractalNoise' ? 'fractalNoise' : 'turbulence',
        baseFrequency: [Math.max(0, fx), Math.max(0, fy)],
        numOctaves: Math.max(1, Math.round(parseSvgNumber(props.numOctaves, 1))),
        seed: parseSvgNumber(props.seed, 0),
        stitchTiles: props.stitchTiles === 'stitch' ? 'stitch' : 'noStitch',
      }
    }
    default:
      return undefined
  }
}

function parseFilterElement(
  element: ReactElement,
  imageHrefs: Set<string>,
): ParsedFilterDef | undefined {
  const props = element.props as Record<string, unknown>
  const id = typeof props.id === 'string' ? props.id : ''
  if (!id) return undefined
  const primitives: ParsedFilterPrimitive[] = []
  Children.forEach(props.children as ReactNode, (child) => {
    if (!isValidElement(child)) return
    const parsed = parseFilterPrimitive(child, imageHrefs)
    if (parsed) primitives.push(parsed)
  })
  return {
    id,
    x: props.x as SvgNumberProp | undefined,
    y: props.y as SvgNumberProp | undefined,
    width: props.width as SvgNumberProp | undefined,
    height: props.height as SvgNumberProp | undefined,
    filterUnits: props.filterUnits === 'userSpaceOnUse' ? 'userSpaceOnUse' : 'objectBoundingBox',
    primitiveUnits:
      props.primitiveUnits === 'objectBoundingBox' ? 'objectBoundingBox' : 'userSpaceOnUse',
    colorInterpolationFilters:
      props.colorInterpolationFilters === 'auto' ||
      props.colorInterpolationFilters === 'sRGB' ||
      props.colorInterpolationFilters === 'linearRGB'
        ? props.colorInterpolationFilters
        : undefined,
    primitives,
  }
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function toSvgAttrName(key: string): string {
  if (key === 'xlinkHref') return 'href'
  if (SVG_CAMEL_ATTRS.has(key)) return key
  return key.replace(/[A-Z]/g, (upper) => `-${upper.toLowerCase()}`)
}

function serializeSvgProps(props: Record<string, unknown>, omitFilter: boolean): string {
  const attrs: string[] = []
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue
    if (NON_XML_PROPS.has(key)) continue
    if (omitFilter && key === 'filter') continue
    if (typeof value === 'function' || typeof value === 'symbol') continue
    if (Array.isArray(value)) {
      attrs.push(`${toSvgAttrName(key)}="${escapeXml(value.join(' '))}"`)
      continue
    }
    if (typeof value === 'object') continue
    attrs.push(`${toSvgAttrName(key)}="${escapeXml(String(value))}"`)
  }
  return attrs.length > 0 ? ` ${attrs.join(' ')}` : ''
}

export function serializeSvgNode(node: ReactNode, omitFilterOnRoot = false): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return escapeXml(String(node))
  if (Array.isArray(node)) return node.map((item) => serializeSvgNode(item, false)).join('')
  if (!isValidElement(node)) return ''
  if (node.type === Fragment) {
    return serializeSvgNode((node.props as { children?: ReactNode }).children, false)
  }
  const key = svgElementKey(node.type)
  if (!key) return ''
  const tag = KNOWN_SVG_TAG_BY_NAME[key] ?? key
  if (tag === 'filter' || tag.startsWith('fe')) return ''
  const props = node.props as Record<string, unknown>
  const attrs = serializeSvgProps(props, omitFilterOnRoot)
  const inner = serializeSvgNode(props.children as ReactNode, false)
  return inner.length > 0 ? `<${tag}${attrs}>${inner}</${tag}>` : `<${tag}${attrs} />`
}

function wrapSvgDocument(
  width: number,
  height: number,
  viewBox: readonly [number, number, number, number] | undefined,
  preserveAspectRatio: string | undefined,
  defsXml: string,
  bodyXml: string,
): string {
  const vbAttr = viewBox ? ` viewBox="${viewBox.join(' ')}"` : ''
  const parAttr = preserveAspectRatio
    ? ` preserveAspectRatio="${escapeXml(preserveAspectRatio)}"`
    : ''
  const defs = defsXml.length > 0 ? `<defs>${defsXml}</defs>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"${vbAttr}${parAttr}>${defs}${bodyXml}</svg>`
}

/**
 * Extracts filter definitions, non-filter `<Defs>`, image references, and
 * ordered paint layers from an `<Svg>` tree for Native Skia filter execution.
 */
export function extractSvgFilterScene(
  rootProps: {
    width?: SvgNumberProp
    height?: SvgNumberProp
    viewBox?: string
    preserveAspectRatio?: string
  },
  children: ReactNode,
): SvgFilterScene {
  const viewBox = parseViewBox(rootProps.viewBox)
  const width = parseSvgNumber(rootProps.width, viewBox?.[2] ?? 100)
  const height = parseSvgNumber(rootProps.height, viewBox?.[3] ?? 100)
  const filters = new Map<string, ParsedFilterDef>()
  const imageHrefs = new Set<string>()
  const defsChunks: string[] = []
  const rawLayers: Array<{ filterId?: string; xml: string }> = []

  const collectDefs = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return
      if (child.type === Fragment) {
        collectDefs((child.props as { children?: ReactNode }).children)
        return
      }
      const key = svgElementKey(child.type)
      if (key === 'Filter') {
        const def = parseFilterElement(child, imageHrefs)
        if (def) filters.set(def.id, def)
        return
      }
      const xml = serializeSvgNode(child, false)
      if (xml) defsChunks.push(xml)
    })
  }

  const collectBody = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return
      if (child.type === Fragment) {
        collectBody((child.props as { children?: ReactNode }).children)
        return
      }
      const key = svgElementKey(child.type)
      if (key === 'Defs') {
        collectDefs((child.props as { children?: ReactNode }).children)
        return
      }
      if (key === 'Filter') {
        const def = parseFilterElement(child, imageHrefs)
        if (def) filters.set(def.id, def)
        return
      }
      const props = child.props as Record<string, unknown>
      const filterId = parseFilterUrlId(props.filter)
      if (filterId) {
        const xml = serializeSvgNode(child, true)
        if (xml) rawLayers.push({ filterId, xml })
      } else {
        const xml = serializeSvgNode(child, false)
        if (xml) rawLayers.push({ xml })
      }
    })
  }

  collectBody(children)
  const defsXml = defsChunks.join('')
  const layers: SvgPaintLayer[] = []
  for (const item of rawLayers) {
    if (item.filterId && filters.has(item.filterId)) {
      layers.push({
        kind: 'filtered',
        filterId: item.filterId,
        svgXml: wrapSvgDocument(
          width,
          height,
          viewBox,
          rootProps.preserveAspectRatio,
          defsXml,
          item.xml,
        ),
      })
    } else {
      layers.push({
        kind: 'unfiltered',
        svgXml: wrapSvgDocument(
          width,
          height,
          viewBox,
          rootProps.preserveAspectRatio,
          defsXml,
          item.xml,
        ),
      })
    }
  }

  return {
    width,
    height,
    viewBox,
    preserveAspectRatio: rootProps.preserveAspectRatio,
    filters,
    imageHrefs: [...imageHrefs],
    layers,
  }
}

export type { HozoSkiaFilterName }
