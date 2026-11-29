import type { SvgChannelSelector, SvgEdgeMode } from './filter-elements.ts'
import {
  type ParsedFilterDef,
  type ParsedFilterPrimitive,
  parseSvgNumber,
  type SvgFilterRect,
} from './filter-graph.ts'

/** Numeric enum values matching `@shopify/react-native-skia`'s Skia C++ enums. */
export const SKIA_BLEND_MODE = {
  Clear: 0,
  Src: 1,
  Dst: 2,
  SrcOver: 3,
  DstOver: 4,
  SrcIn: 5,
  DstIn: 6,
  SrcOut: 7,
  DstOut: 8,
  SrcATop: 9,
  DstATop: 10,
  Xor: 11,
  Plus: 12,
  Modulate: 13,
  Screen: 14,
  Overlay: 15,
  Darken: 16,
  Lighten: 17,
  ColorDodge: 18,
  ColorBurn: 19,
  HardLight: 20,
  SoftLight: 21,
  Difference: 22,
  Exclusion: 23,
  Multiply: 24,
  Hue: 25,
  Saturation: 26,
  Color: 27,
  Luminosity: 28,
} as const

export const SKIA_TILE_MODE = {
  Clamp: 0,
  Repeat: 1,
  Mirror: 2,
  Decal: 3,
} as const

export const SKIA_COLOR_CHANNEL = {
  R: 0,
  G: 1,
  B: 2,
  A: 3,
} as const

export const SKIA_FILTER_MODE = {
  Nearest: 0,
  Linear: 1,
} as const

export const SKIA_MIPMAP_MODE = {
  None: 0,
  Nearest: 1,
  Linear: 2,
} as const

export interface SkRectLike {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface SkImageLike {
  width(): number
  height(): number
}

export interface SkRuntimeShaderBuilderLike {
  setUniform(name: string, value: readonly number[]): void
}

export interface SkRuntimeEffectLike {
  source(): string
}

export interface SkPaintLike {
  setImageFilter(filter: unknown | null): void
}

export interface SkCanvasLike {
  saveLayer(paint?: SkPaintLike): number
  restore(): void
  drawSvg(svgDom: unknown, width?: number, height?: number): void
}

export interface SkPictureRecorderLike {
  beginRecording(bounds: SkRectLike): SkCanvasLike
  finishRecordingAsPicture(): unknown
}

/**
 * Structural subset of `@shopify/react-native-skia`'s `Skia` JSI facade used
 * by Hozo's SVG filter engine. Typing against the structural surface lets the
 * exact same graph builder run on device against real Skia and in Node unit
 * tests against a deterministic recording runtime.
 */
export interface SkiaFilterRuntime {
  XYWHRect(x: number, y: number, width: number, height: number): SkRectLike
  Color(color: string): unknown
  Paint(): SkPaintLike
  PictureRecorder(): SkPictureRecorderLike
  SVG: {
    MakeFromString(str: string): unknown | null
  }
  RuntimeEffect: {
    Make(sksl: string): SkRuntimeEffectLike | null
  }
  RuntimeShaderBuilder(effect: SkRuntimeEffectLike): SkRuntimeShaderBuilderLike
  ColorFilter: {
    MakeMatrix(matrix: number[]): unknown
  }
  Shader: {
    MakeColor(color: unknown): unknown
    MakeTurbulence(
      baseFreqX: number,
      baseFreqY: number,
      octaves: number,
      seed: number,
      tileW: number,
      tileH: number,
    ): unknown
    MakeFractalNoise(
      baseFreqX: number,
      baseFreqY: number,
      octaves: number,
      seed: number,
      tileW: number,
      tileH: number,
    ): unknown
  }
  ImageFilter: {
    MakeOffset(
      dx: number,
      dy: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeBlur(
      sigmaX: number,
      sigmaY: number,
      mode: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeColorFilter(
      colorFilter: unknown,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeDropShadow(
      dx: number,
      dy: number,
      sigmaX: number,
      sigmaY: number,
      color: unknown,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeErode(rx: number, ry: number, input?: unknown | null, cropRect?: SkRectLike | null): unknown
    MakeDilate(
      rx: number,
      ry: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeBlend(
      mode: number,
      background: unknown,
      foreground?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeArithmetic(
      k1: number,
      k2: number,
      k3: number,
      k4: number,
      enforcePMColor: boolean,
      background?: unknown | null,
      foreground?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeDisplacementMap(
      channelX: number,
      channelY: number,
      scale: number,
      displacement: unknown,
      color?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeMatrixConvolution(
      kernelSizeX: number,
      kernelSizeY: number,
      kernel: number[],
      gain: number,
      bias: number,
      kernelOffsetX: number,
      kernelOffsetY: number,
      tileMode: number,
      convolveAlpha: boolean,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeMerge(filters: Array<unknown | null>, cropRect?: SkRectLike | null): unknown
    MakeShader(shader: unknown, dither?: boolean, cropRect?: SkRectLike | null): unknown
    MakeTile(src: SkRectLike, dst: SkRectLike, input?: unknown | null): unknown
    MakeImage(
      image: SkImageLike,
      srcRect?: SkRectLike | null,
      dstRect?: SkRectLike | null,
      filterMode?: number,
      mipmap?: number,
    ): unknown
    MakeEmpty(): unknown
    MakeRuntimeShader(
      builder: SkRuntimeShaderBuilderLike,
      childShaderName: string | null,
      input?: unknown | null,
    ): unknown
    MakeDistantLitDiffuse(
      direction: { x: number; y: number; z: number },
      lightColor: unknown,
      surfaceScale: number,
      kd: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakePointLitDiffuse(
      location: { x: number; y: number; z: number },
      lightColor: unknown,
      surfaceScale: number,
      kd: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeSpotLitDiffuse(
      location: { x: number; y: number; z: number },
      target: { x: number; y: number; z: number },
      falloffExponent: number,
      cutoffAngle: number,
      lightColor: unknown,
      surfaceScale: number,
      kd: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeDistantLitSpecular(
      direction: { x: number; y: number; z: number },
      lightColor: unknown,
      surfaceScale: number,
      ks: number,
      shininess: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakePointLitSpecular(
      location: { x: number; y: number; z: number },
      lightColor: unknown,
      surfaceScale: number,
      ks: number,
      shininess: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
    MakeSpotLitSpecular(
      location: { x: number; y: number; z: number },
      target: { x: number; y: number; z: number },
      falloffExponent: number,
      cutoffAngle: number,
      lightColor: unknown,
      surfaceScale: number,
      ks: number,
      shininess: number,
      input?: unknown | null,
      cropRect?: SkRectLike | null,
    ): unknown
  }
}

export interface SkiaFilterBuildContext {
  width: number
  height: number
  images?: ReadonlyMap<string, SkImageLike>
}

const SOURCE_ALPHA_MATRIX = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]

const IDENTITY_COLOR_MATRIX = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]

const LUMINANCE_TO_ALPHA_MATRIX = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.2126, 0.7152, 0.0722, 0, 0,
]

export function svgColorMatrixValues(
  type: 'matrix' | 'saturate' | 'hueRotate' | 'luminanceToAlpha',
  values: readonly number[],
): number[] {
  switch (type) {
    case 'luminanceToAlpha':
      return [...LUMINANCE_TO_ALPHA_MATRIX]
    case 'saturate': {
      const s = values[0] ?? 1
      return [
        0.213 + 0.787 * s,
        0.715 - 0.715 * s,
        0.072 - 0.072 * s,
        0,
        0,
        0.213 - 0.213 * s,
        0.715 + 0.285 * s,
        0.072 - 0.072 * s,
        0,
        0,
        0.213 - 0.213 * s,
        0.715 - 0.715 * s,
        0.072 + 0.928 * s,
        0,
        0,
        0,
        0,
        0,
        1,
        0,
      ]
    }
    case 'hueRotate': {
      const rad = ((values[0] ?? 0) * Math.PI) / 180
      const c = Math.cos(rad)
      const s = Math.sin(rad)
      return [
        0.213 + c * 0.787 - s * 0.213,
        0.715 - c * 0.715 - s * 0.715,
        0.072 - c * 0.072 + s * 0.928,
        0,
        0,
        0.213 - c * 0.213 + s * 0.143,
        0.715 + c * 0.285 + s * 0.14,
        0.072 - c * 0.072 - s * 0.283,
        0,
        0,
        0.213 - c * 0.213 - s * 0.787,
        0.715 - c * 0.715 + s * 0.715,
        0.072 + c * 0.928 + s * 0.072,
        0,
        0,
        0,
        0,
        0,
        1,
        0,
      ]
    }
    default:
      return values.length === 20 ? [...values] : [...IDENTITY_COLOR_MATRIX]
  }
}

function resolveCoord(
  raw: number | string | undefined,
  extent: number,
  objectBoundingBox: boolean,
  fallback: number,
): number {
  if (raw === undefined) return fallback
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return fallback
    return objectBoundingBox ? raw * extent : raw
  }
  const trimmed = raw.trim()
  if (trimmed.endsWith('%')) {
    const pct = Number.parseFloat(trimmed.slice(0, -1))
    return Number.isFinite(pct) ? (pct / 100) * extent : fallback
  }
  const n = parseSvgNumber(trimmed, Number.NaN)
  if (!Number.isFinite(n)) return fallback
  return objectBoundingBox ? n * extent : n
}

export function resolveFilterRegionRect(
  skia: SkiaFilterRuntime,
  rect: SvgFilterRect,
  objectBoundingBox: boolean,
  boundsWidth: number,
  boundsHeight: number,
  defaults: readonly [x: number, y: number, w: number, h: number],
): SkRectLike {
  const x = resolveCoord(rect.x, boundsWidth, objectBoundingBox, defaults[0])
  const y = resolveCoord(rect.y, boundsHeight, objectBoundingBox, defaults[1])
  const width = Math.max(0, resolveCoord(rect.width, boundsWidth, objectBoundingBox, defaults[2]))
  const height = Math.max(
    0,
    resolveCoord(rect.height, boundsHeight, objectBoundingBox, defaults[3]),
  )
  return skia.XYWHRect(x, y, width, height)
}

function resolveOptionalCropRect(
  skia: SkiaFilterRuntime,
  primitive: SvgFilterRect,
  filterDef: ParsedFilterDef,
  boundsWidth: number,
  boundsHeight: number,
  filterRegion: SkRectLike,
): SkRectLike | null {
  if (
    primitive.x === undefined &&
    primitive.y === undefined &&
    primitive.width === undefined &&
    primitive.height === undefined
  ) {
    return null
  }
  return resolveFilterRegionRect(
    skia,
    primitive,
    filterDef.primitiveUnits === 'objectBoundingBox',
    boundsWidth,
    boundsHeight,
    [filterRegion.x, filterRegion.y, filterRegion.width, filterRegion.height],
  )
}

function edgeModeToTileMode(mode: SvgEdgeMode): number {
  switch (mode) {
    case 'duplicate':
      return SKIA_TILE_MODE.Clamp
    case 'wrap':
      return SKIA_TILE_MODE.Repeat
    default:
      return SKIA_TILE_MODE.Decal
  }
}

function channelToSkia(channel: SvgChannelSelector): number {
  return SKIA_COLOR_CHANNEL[channel]
}

function blendModeToSkia(mode: string): number {
  switch (mode) {
    case 'multiply':
      return SKIA_BLEND_MODE.Multiply
    case 'screen':
      return SKIA_BLEND_MODE.Screen
    case 'overlay':
      return SKIA_BLEND_MODE.Overlay
    case 'darken':
      return SKIA_BLEND_MODE.Darken
    case 'lighten':
      return SKIA_BLEND_MODE.Lighten
    case 'color-dodge':
      return SKIA_BLEND_MODE.ColorDodge
    case 'color-burn':
      return SKIA_BLEND_MODE.ColorBurn
    case 'hard-light':
      return SKIA_BLEND_MODE.HardLight
    case 'soft-light':
      return SKIA_BLEND_MODE.SoftLight
    case 'difference':
      return SKIA_BLEND_MODE.Difference
    case 'exclusion':
      return SKIA_BLEND_MODE.Exclusion
    case 'hue':
      return SKIA_BLEND_MODE.Hue
    case 'saturation':
      return SKIA_BLEND_MODE.Saturation
    case 'color':
      return SKIA_BLEND_MODE.Color
    case 'luminosity':
      return SKIA_BLEND_MODE.Luminosity
    default:
      return SKIA_BLEND_MODE.SrcOver
  }
}

function compositeOperatorToBlendMode(
  operator: 'over' | 'in' | 'out' | 'atop' | 'xor' | 'lighter',
): number {
  switch (operator) {
    case 'in':
      return SKIA_BLEND_MODE.SrcIn
    case 'out':
      return SKIA_BLEND_MODE.SrcOut
    case 'atop':
      return SKIA_BLEND_MODE.SrcATop
    case 'xor':
      return SKIA_BLEND_MODE.Xor
    case 'lighter':
      return SKIA_BLEND_MODE.Plus
    default:
      return SKIA_BLEND_MODE.SrcOver
  }
}

function colorWithOpacity(color: string, opacity: number): string {
  const clamped = Math.max(0, Math.min(1, opacity))
  if (clamped >= 1) return color
  const trimmed = color.trim()
  const hex = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const digits = hex[1]!
    const r =
      digits.length === 3
        ? Number.parseInt(digits[0]! + digits[0]!, 16)
        : Number.parseInt(digits.slice(0, 2), 16)
    const g =
      digits.length === 3
        ? Number.parseInt(digits[1]! + digits[1]!, 16)
        : Number.parseInt(digits.slice(2, 4), 16)
    const b =
      digits.length === 3
        ? Number.parseInt(digits[2]! + digits[2]!, 16)
        : Number.parseInt(digits.slice(4, 6), 16)
    return `rgba(${r}, ${g}, ${b}, ${clamped})`
  }
  const rgb = trimmed.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i)
  if (rgb) return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${clamped})`
  if (trimmed.toLowerCase() === 'black') return `rgba(0, 0, 0, ${clamped})`
  if (trimmed.toLowerCase() === 'white') return `rgba(255, 255, 255, ${clamped})`
  return color
}

/**
 * Compiles one parsed `<Filter>` DAG into a single Skia `SkImageFilter` ready
 * to attach to `paint.setImageFilter(...)`.
 */
export function buildSkiaFilterGraph(
  skia: SkiaFilterRuntime,
  filterDef: ParsedFilterDef,
  context: SkiaFilterBuildContext,
): unknown | null {
  if (filterDef.primitives.length === 0) return null
  const filterRegion = resolveFilterRegionRect(
    skia,
    filterDef,
    filterDef.filterUnits === 'objectBoundingBox',
    context.width,
    context.height,
    [-0.1 * context.width, -0.1 * context.height, 1.2 * context.width, 1.2 * context.height],
  )

  const results = new Map<string, unknown | null>()
  const resultRegions = new Map<string, SkRectLike>()
  let lastResult: unknown | null = null
  let lastRegion: SkRectLike = filterRegion
  let sourceAlphaCache: unknown | undefined

  const sourceAlpha = () => {
    if (sourceAlphaCache === undefined) {
      sourceAlphaCache = skia.ImageFilter.MakeColorFilter(
        skia.ColorFilter.MakeMatrix(SOURCE_ALPHA_MATRIX),
        null,
      )
    }
    return sourceAlphaCache
  }

  const identitySource = () => skia.ImageFilter.MakeOffset(0, 0, null)

  const resolveInput = (name: string | undefined): unknown | null => {
    if (name === undefined || name === '') return lastResult
    if (name === 'SourceGraphic') return null
    if (name === 'SourceAlpha') return sourceAlpha()
    if (results.has(name)) return results.get(name) ?? null
    return lastResult
  }

  const resolveInputNonNull = (name: string | undefined): unknown =>
    resolveInput(name) ?? identitySource()

  const resolveInputRegion = (name: string | undefined): SkRectLike => {
    if (name && resultRegions.has(name)) return resultRegions.get(name)!
    return lastRegion
  }

  for (const primitive of filterDef.primitives) {
    const cropRect = resolveOptionalCropRect(
      skia,
      primitive,
      filterDef,
      context.width,
      context.height,
      filterRegion,
    )
    const built = compileFilterPrimitive(
      skia,
      primitive,
      cropRect,
      filterRegion,
      resolveInput,
      resolveInputNonNull,
      resolveInputRegion,
      context,
    )
    if (built === undefined) continue
    lastResult = built
    lastRegion = cropRect ?? filterRegion
    if (primitive.result) {
      results.set(primitive.result, built)
      resultRegions.set(primitive.result, lastRegion)
    }
  }

  return lastResult
}

function compileFilterPrimitive(
  skia: SkiaFilterRuntime,
  primitive: ParsedFilterPrimitive,
  cropRect: SkRectLike | null,
  filterRegion: SkRectLike,
  resolveInput: (name: string | undefined) => unknown | null,
  resolveInputNonNull: (name: string | undefined) => unknown,
  _resolveInputRegion: (name: string | undefined) => SkRectLike,
  _context: SkiaFilterBuildContext,
): unknown | null | undefined {
  switch (primitive.kind) {
    case 'FeBlend':
      return skia.ImageFilter.MakeBlend(
        blendModeToSkia(primitive.mode),
        resolveInputNonNull(primitive.in2),
        resolveInput(primitive.in),
        cropRect,
      )
    case 'FeColorMatrix':
      return skia.ImageFilter.MakeColorFilter(
        skia.ColorFilter.MakeMatrix(svgColorMatrixValues(primitive.type, primitive.values)),
        resolveInput(primitive.in),
        cropRect,
      )
    case 'FeComposite':
      if (primitive.operator === 'arithmetic') {
        return skia.ImageFilter.MakeArithmetic(
          primitive.k1,
          primitive.k2,
          primitive.k3,
          primitive.k4,
          true,
          resolveInput(primitive.in2),
          resolveInput(primitive.in),
          cropRect,
        )
      }
      return skia.ImageFilter.MakeBlend(
        compositeOperatorToBlendMode(primitive.operator),
        resolveInputNonNull(primitive.in2),
        resolveInput(primitive.in),
        cropRect,
      )
    case 'FeDisplacementMap':
      return skia.ImageFilter.MakeDisplacementMap(
        channelToSkia(primitive.xChannelSelector),
        channelToSkia(primitive.yChannelSelector),
        primitive.scale,
        resolveInputNonNull(primitive.in2),
        resolveInput(primitive.in),
        cropRect,
      )
    case 'FeDropShadow':
      return skia.ImageFilter.MakeDropShadow(
        primitive.dx,
        primitive.dy,
        primitive.stdDeviation[0],
        primitive.stdDeviation[1],
        skia.Color(colorWithOpacity(primitive.floodColor, primitive.floodOpacity)),
        resolveInput(primitive.in),
        cropRect,
      )
    case 'FeFlood':
      return skia.ImageFilter.MakeShader(
        skia.Shader.MakeColor(
          skia.Color(colorWithOpacity(primitive.floodColor, primitive.floodOpacity)),
        ),
        false,
        cropRect ?? filterRegion,
      )
    case 'FeGaussianBlur':
      return skia.ImageFilter.MakeBlur(
        primitive.stdDeviation[0],
        primitive.stdDeviation[1],
        edgeModeToTileMode(primitive.edgeMode),
        resolveInput(primitive.in),
        cropRect,
      )
    case 'FeMerge':
      return skia.ImageFilter.MakeMerge(
        primitive.nodes.map((node) => resolveInput(node.in)),
        cropRect,
      )
    case 'FeMorphology':
      return primitive.operator === 'dilate'
        ? skia.ImageFilter.MakeDilate(
            primitive.radius[0],
            primitive.radius[1],
            resolveInput(primitive.in),
            cropRect,
          )
        : skia.ImageFilter.MakeErode(
            primitive.radius[0],
            primitive.radius[1],
            resolveInput(primitive.in),
            cropRect,
          )
    case 'FeOffset':
      return skia.ImageFilter.MakeOffset(
        primitive.dx,
        primitive.dy,
        resolveInput(primitive.in),
        cropRect,
      )
    default:
      return undefined
  }
}
