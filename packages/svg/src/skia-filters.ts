import type { SvgChannelSelector, SvgEdgeMode } from './filter-elements.ts'
import {
  type ParsedFilterDef,
  type ParsedFilterPrimitive,
  type ParsedTransferFunc,
  parseSvgNumber,
  type SvgFilterRect,
  type SvgFilterScene,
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

const COMPONENT_TRANSFER_EFFECT_CACHE = new WeakMap<
  object,
  Map<string, SkRuntimeEffectLike | null>
>()
const MAX_CACHED_TRANSFER_EFFECTS = 64

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function formatSkslFloat(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  const text = Object.is(safe, -0) ? '0' : String(safe)
  return /[eE.]/.test(text) ? text : `${text}.0`
}

function resolveChannelFuncs(
  funcs: readonly ParsedTransferFunc[],
): Record<'R' | 'G' | 'B' | 'A', ParsedTransferFunc | undefined> {
  const map: Record<'R' | 'G' | 'B' | 'A', ParsedTransferFunc | undefined> = {
    R: undefined,
    G: undefined,
    B: undefined,
    A: undefined,
  }
  // Per W3C Filter Effects 1 §9.3, when multiple transfer elements target the
  // same channel inside one `feComponentTransfer`, the last one wins.
  for (const fn of funcs) map[fn.channel] = fn
  return map
}

function evaluateTransferChannel(value: number, fn: ParsedTransferFunc | undefined): number {
  const c = clamp01(value)
  if (!fn || fn.type === 'identity') return c
  switch (fn.type) {
    case 'linear':
      return clamp01(fn.slope * c + fn.intercept)
    case 'gamma':
      return clamp01(
        fn.amplitude * (c === 0 && fn.exponent === 0 ? 1 : c ** fn.exponent) + fn.offset,
      )
    case 'table': {
      const vals = fn.tableValues
      if (vals.length === 0) return c
      if (vals.length === 1) return clamp01(vals[0]!)
      if (c >= 1) return clamp01(vals[vals.length - 1]!)
      const n = vals.length - 1
      const scaled = c * n
      const k = Math.min(n - 1, Math.floor(scaled))
      const t = scaled - k
      return clamp01(vals[k]! + t * (vals[k + 1]! - vals[k]!))
    }
    case 'discrete': {
      const vals = fn.tableValues
      if (vals.length === 0) return c
      if (c >= 1) return clamp01(vals[vals.length - 1]!)
      const k = Math.min(vals.length - 1, Math.floor(c * vals.length))
      return clamp01(vals[k]!)
    }
  }
}

/**
 * Pure reference evaluator for W3C `feComponentTransfer` in non-premultiplied
 * `[0, 1]` RGBA space, matching the SkSL runtime shader emitted for Skia.
 */
export function evaluateComponentTransfer(
  rgba: readonly [r: number, g: number, b: number, a: number],
  funcs: readonly ParsedTransferFunc[],
): [r: number, g: number, b: number, a: number] {
  const byChannel = resolveChannelFuncs(funcs)
  return [
    evaluateTransferChannel(rgba[0], byChannel.R),
    evaluateTransferChannel(rgba[1], byChannel.G),
    evaluateTransferChannel(rgba[2], byChannel.B),
    evaluateTransferChannel(rgba[3], byChannel.A),
  ]
}

function emitSkslChannelFunction(name: string, fn: ParsedTransferFunc | undefined): string {
  if (!fn || fn.type === 'identity') {
    return `float ${name}(float c) { return clamp(c, 0.0, 1.0); }`
  }
  switch (fn.type) {
    case 'linear':
      return `float ${name}(float c) { return clamp(${formatSkslFloat(fn.slope)} * clamp(c, 0.0, 1.0) + ${formatSkslFloat(fn.intercept)}, 0.0, 1.0); }`
    case 'gamma': {
      const amp = formatSkslFloat(fn.amplitude)
      const exp = formatSkslFloat(fn.exponent)
      const off = formatSkslFloat(fn.offset)
      if (fn.exponent === 0) {
        return `float ${name}(float c) { return clamp(${amp} + ${off}, 0.0, 1.0); }`
      }
      return `float ${name}(float c) { float x = clamp(c, 0.0, 1.0); float p = x <= 0.0 ? 0.0 : pow(x, ${exp}); return clamp(${amp} * p + ${off}, 0.0, 1.0); }`
    }
    case 'table': {
      const vals = fn.tableValues
      if (vals.length === 0) return `float ${name}(float c) { return clamp(c, 0.0, 1.0); }`
      if (vals.length === 1) {
        return `float ${name}(float c) { return clamp(${formatSkslFloat(vals[0]!)}, 0.0, 1.0); }`
      }
      const n = vals.length - 1
      const branches: string[] = [
        `float x = clamp(c, 0.0, 1.0);`,
        `if (x >= 1.0) return clamp(${formatSkslFloat(vals[n]!)}, 0.0, 1.0);`,
        `float s = x * ${formatSkslFloat(n)};`,
      ]
      for (let k = 0; k < n; k += 1) {
        const v0 = formatSkslFloat(vals[k]!)
        const v1 = formatSkslFloat(vals[k + 1]!)
        const cond = k === n - 1 ? '' : `if (s < ${formatSkslFloat(k + 1)}) `
        branches.push(
          `${cond}return clamp(mix(${v0}, ${v1}, s - ${formatSkslFloat(k)}), 0.0, 1.0);`,
        )
      }
      return `float ${name}(float c) { ${branches.join(' ')} }`
    }
    case 'discrete': {
      const vals = fn.tableValues
      if (vals.length === 0) return `float ${name}(float c) { return clamp(c, 0.0, 1.0); }`
      const n = vals.length
      const branches: string[] = [
        `float x = clamp(c, 0.0, 1.0);`,
        `if (x >= 1.0) return clamp(${formatSkslFloat(vals[n - 1]!)}, 0.0, 1.0);`,
        `float s = x * ${formatSkslFloat(n)};`,
      ]
      for (let k = 0; k < n; k += 1) {
        const v = formatSkslFloat(vals[k]!)
        const cond = k === n - 1 ? '' : `if (s < ${formatSkslFloat(k + 1)}) `
        branches.push(`${cond}return clamp(${v}, 0.0, 1.0);`)
      }
      return `float ${name}(float c) { ${branches.join(' ')} }`
    }
  }
}

/**
 * Generates an SkSL `RuntimeEffect` shader implementing W3C `feComponentTransfer`
 * across all four RGBA channels in unpremultiplied space, returning premultiplied
 * `half4` output for Skia's `MakeRuntimeShader`.
 */
export function buildComponentTransferSksl(funcs: readonly ParsedTransferFunc[]): string {
  const byChannel = resolveChannelFuncs(funcs)
  return [
    'uniform shader input;',
    emitSkslChannelFunction('transferR', byChannel.R),
    emitSkslChannelFunction('transferG', byChannel.G),
    emitSkslChannelFunction('transferB', byChannel.B),
    emitSkslChannelFunction('transferA', byChannel.A),
    'half4 main(float2 coord) {',
    '  half4 p = input.eval(coord);',
    '  float a = clamp(float(p.a), 0.0, 1.0);',
    '  float3 rgb = a > 0.0001 ? clamp(float3(p.rgb) / a, 0.0, 1.0) : float3(0.0);',
    '  float outR = transferR(rgb.r);',
    '  float outG = transferG(rgb.g);',
    '  float outB = transferB(rgb.b);',
    '  float outA = transferA(a);',
    '  return half4(half3(outR * outA, outG * outA, outB * outA), half(outA));',
    '}',
  ].join('\n')
}

function compileComponentTransferEffect(
  skia: SkiaFilterRuntime,
  sksl: string,
): SkRuntimeEffectLike | null {
  let bySource = COMPONENT_TRANSFER_EFFECT_CACHE.get(skia)
  if (!bySource) {
    bySource = new Map()
    COMPONENT_TRANSFER_EFFECT_CACHE.set(skia, bySource)
  }
  if (bySource.has(sksl)) return bySource.get(sksl) ?? null
  const compiled = skia.RuntimeEffect.Make(sksl)
  if (bySource.size >= MAX_CACHED_TRANSFER_EFFECTS) {
    const oldest = bySource.keys().next().value
    if (oldest !== undefined) bySource.delete(oldest)
  }
  bySource.set(sksl, compiled)
  return compiled
}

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

/**
 * Computes the destination rectangle inside `target` for a source image of
 * `(srcWidth, srcHeight)` under SVG's `preserveAspectRatio` specification.
 */
export function computeAspectRatioRect(
  srcWidth: number,
  srcHeight: number,
  target: SkRectLike,
  preserveAspectRatio: string,
): SkRectLike {
  const trimmed = preserveAspectRatio.trim()
  if (
    trimmed === 'none' ||
    srcWidth <= 0 ||
    srcHeight <= 0 ||
    target.width <= 0 ||
    target.height <= 0
  ) {
    return target
  }
  const parts = trimmed.split(/\s+/).filter(Boolean)
  const align = parts[0] ?? 'xMidYMid'
  const meetOrSlice = parts[1] === 'slice' ? 'slice' : 'meet'
  const scaleX = target.width / srcWidth
  const scaleY = target.height / srcHeight
  const scale = meetOrSlice === 'slice' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY)
  const drawW = srcWidth * scale
  const drawH = srcHeight * scale
  const dx = align.startsWith('xMin')
    ? 0
    : align.startsWith('xMax')
      ? target.width - drawW
      : (target.width - drawW) / 2
  const dy = align.endsWith('YMin')
    ? 0
    : align.endsWith('YMax')
      ? target.height - drawH
      : (target.height - drawH) / 2
  return { x: target.x + dx, y: target.y + dy, width: drawW, height: drawH }
}

/**
 * Converts W3C SVG `feDistantLight` `(azimuth, elevation)` angles in degrees
 * into the unit direction vector expected by Skia's `MakeDistantLit*`.
 */
export function distantLightDirection(
  azimuthDeg: number,
  elevationDeg: number,
): { x: number; y: number; z: number } {
  const az = (azimuthDeg * Math.PI) / 180
  const el = (elevationDeg * Math.PI) / 180
  const cosEl = Math.cos(el)
  return {
    x: Math.cos(az) * cosEl,
    y: Math.sin(az) * cosEl,
    z: Math.sin(el),
  }
}

/**
 * Records a parsed `SvgFilterScene` into an immutable `SkPicture`, drawing
 * unfiltered layers directly via `SkSVGDOM` and wrapping filtered layers in a
 * `saveLayer` paint holding the compiled `SkImageFilter` DAG.
 */
export function renderSvgFilterSceneToPicture(
  skia: SkiaFilterRuntime,
  scene: SvgFilterScene,
  images?: ReadonlyMap<string, SkImageLike>,
): unknown {
  const width = Number.isFinite(scene.width) && scene.width > 0 ? scene.width : 100
  const height = Number.isFinite(scene.height) && scene.height > 0 ? scene.height : 100
  const compiledFilters = new Map<string, unknown | null>()
  const context: SkiaFilterBuildContext = { width, height, images }
  for (const [id, def] of scene.filters) {
    compiledFilters.set(id, buildSkiaFilterGraph(skia, def, context))
  }

  const recorder = skia.PictureRecorder()
  const canvas = recorder.beginRecording(skia.XYWHRect(0, 0, width, height))

  for (const layer of scene.layers) {
    const dom = skia.SVG.MakeFromString(layer.svgXml)
    if (!dom) continue
    if (layer.kind === 'filtered') {
      const filter = compiledFilters.get(layer.filterId) ?? null
      if (filter !== null) {
        const paint = skia.Paint()
        paint.setImageFilter(filter)
        canvas.saveLayer(paint)
        canvas.drawSvg(dom, width, height)
        canvas.restore()
        continue
      }
    }
    canvas.drawSvg(dom, width, height)
  }

  return recorder.finishRecordingAsPicture()
}

function compileFilterPrimitive(
  skia: SkiaFilterRuntime,
  primitive: ParsedFilterPrimitive,
  cropRect: SkRectLike | null,
  filterRegion: SkRectLike,
  resolveInput: (name: string | undefined) => unknown | null,
  resolveInputNonNull: (name: string | undefined) => unknown,
  resolveInputRegion: (name: string | undefined) => SkRectLike,
  context: SkiaFilterBuildContext,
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
    case 'FeComponentTransfer': {
      const input = resolveInput(primitive.in)
      const sksl = buildComponentTransferSksl(primitive.funcs)
      const effect = compileComponentTransferEffect(skia, sksl)
      if (!effect) return input
      const builder = skia.RuntimeShaderBuilder(effect)
      return skia.ImageFilter.MakeRuntimeShader(builder, 'input', input)
    }
    case 'FeConvolveMatrix': {
      const [orderX, orderY] = primitive.order
      const expected = orderX * orderY
      const input = resolveInput(primitive.in)
      if (primitive.kernelMatrix.length !== expected || expected === 0) return input
      // W3C `feConvolveMatrix` indexes `kernelMatrix[orderX - j - 1, orderY - i - 1]`
      // (true convolution), while Skia's `MakeMatrixConvolution` correlates directly;
      // reversing the kernel with `(targetX, targetY)` as the kernel offset matches
      // W3C Filter Effects 1 §9.5 for every kernel and target position.
      const reversedKernel = [...primitive.kernelMatrix].reverse()
      const kernelSum = primitive.kernelMatrix.reduce((acc, value) => acc + value, 0)
      const rawDivisor =
        primitive.divisor !== undefined ? primitive.divisor : kernelSum === 0 ? 1 : kernelSum
      const divisor = rawDivisor === 0 ? 1 : rawDivisor
      const targetX = Math.max(0, Math.min(orderX - 1, primitive.targetX ?? Math.floor(orderX / 2)))
      const targetY = Math.max(0, Math.min(orderY - 1, primitive.targetY ?? Math.floor(orderY / 2)))
      return skia.ImageFilter.MakeMatrixConvolution(
        orderX,
        orderY,
        reversedKernel,
        1 / divisor,
        primitive.bias,
        targetX,
        targetY,
        edgeModeToTileMode(primitive.edgeMode),
        !primitive.preserveAlpha,
        input,
        cropRect,
      )
    }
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
    case 'FeDiffuseLighting': {
      if (!primitive.light) return skia.ImageFilter.MakeEmpty()
      const lightColor = skia.Color(primitive.lightingColor)
      const input = resolveInput(primitive.in)
      if (primitive.light.kind === 'distant') {
        return skia.ImageFilter.MakeDistantLitDiffuse(
          distantLightDirection(primitive.light.azimuth, primitive.light.elevation),
          lightColor,
          primitive.surfaceScale,
          primitive.diffuseConstant,
          input,
          cropRect,
        )
      }
      if (primitive.light.kind === 'point') {
        return skia.ImageFilter.MakePointLitDiffuse(
          { x: primitive.light.x, y: primitive.light.y, z: primitive.light.z },
          lightColor,
          primitive.surfaceScale,
          primitive.diffuseConstant,
          input,
          cropRect,
        )
      }
      return skia.ImageFilter.MakeSpotLitDiffuse(
        { x: primitive.light.x, y: primitive.light.y, z: primitive.light.z },
        {
          x: primitive.light.pointsAtX,
          y: primitive.light.pointsAtY,
          z: primitive.light.pointsAtZ,
        },
        primitive.light.specularExponent,
        primitive.light.limitingConeAngle ?? 180,
        lightColor,
        primitive.surfaceScale,
        primitive.diffuseConstant,
        input,
        cropRect,
      )
    }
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
    case 'FeImage': {
      const image = primitive.href ? context.images?.get(primitive.href) : undefined
      if (!image) return skia.ImageFilter.MakeEmpty()
      const srcWidth = image.width()
      const srcHeight = image.height()
      const target = cropRect ?? filterRegion
      const fitted = computeAspectRatioRect(
        srcWidth,
        srcHeight,
        target,
        primitive.preserveAspectRatio,
      )
      return skia.ImageFilter.MakeImage(
        image,
        skia.XYWHRect(0, 0, srcWidth, srcHeight),
        skia.XYWHRect(fitted.x, fitted.y, fitted.width, fitted.height),
        SKIA_FILTER_MODE.Linear,
        SKIA_MIPMAP_MODE.None,
      )
    }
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
    case 'FeSpecularLighting': {
      if (!primitive.light) return skia.ImageFilter.MakeEmpty()
      const lightColor = skia.Color(primitive.lightingColor)
      const input = resolveInput(primitive.in)
      // W3C Filter Effects 1 §9.21 restricts specularExponent to [1, 128].
      const shininess = Math.max(1, Math.min(128, primitive.specularExponent))
      if (primitive.light.kind === 'distant') {
        return skia.ImageFilter.MakeDistantLitSpecular(
          distantLightDirection(primitive.light.azimuth, primitive.light.elevation),
          lightColor,
          primitive.surfaceScale,
          primitive.specularConstant,
          shininess,
          input,
          cropRect,
        )
      }
      if (primitive.light.kind === 'point') {
        return skia.ImageFilter.MakePointLitSpecular(
          { x: primitive.light.x, y: primitive.light.y, z: primitive.light.z },
          lightColor,
          primitive.surfaceScale,
          primitive.specularConstant,
          shininess,
          input,
          cropRect,
        )
      }
      return skia.ImageFilter.MakeSpotLitSpecular(
        { x: primitive.light.x, y: primitive.light.y, z: primitive.light.z },
        {
          x: primitive.light.pointsAtX,
          y: primitive.light.pointsAtY,
          z: primitive.light.pointsAtZ,
        },
        primitive.light.specularExponent,
        primitive.light.limitingConeAngle ?? 180,
        lightColor,
        primitive.surfaceScale,
        primitive.specularConstant,
        shininess,
        input,
        cropRect,
      )
    }
    case 'FeTile': {
      const src = resolveInputRegion(primitive.in)
      const dst = cropRect ?? filterRegion
      return skia.ImageFilter.MakeTile(src, dst, resolveInput(primitive.in))
    }
    case 'FeTurbulence': {
      const region = cropRect ?? filterRegion
      const tileW = primitive.stitchTiles === 'stitch' ? Math.max(1, Math.round(region.width)) : 0
      const tileH = primitive.stitchTiles === 'stitch' ? Math.max(1, Math.round(region.height)) : 0
      const shader =
        primitive.type === 'fractalNoise'
          ? skia.Shader.MakeFractalNoise(
              primitive.baseFrequency[0],
              primitive.baseFrequency[1],
              primitive.numOctaves,
              primitive.seed,
              tileW,
              tileH,
            )
          : skia.Shader.MakeTurbulence(
              primitive.baseFrequency[0],
              primitive.baseFrequency[1],
              primitive.numOctaves,
              primitive.seed,
              tileW,
              tileH,
            )
      return skia.ImageFilter.MakeShader(shader, false, region)
    }
    default:
      return undefined
  }
}
