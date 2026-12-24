import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { CanvasPoint } from './hit-test.ts'

export interface CanvasPressEvent {
  /** Position in the root Canvas scene coordinate system. */
  point: CanvasPoint
  /** Position in logical CSS pixels or React Native points. */
  surfacePoint: CanvasPoint
  /** Browser-style modifier state, also present (as false) on touch-only hosts. */
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  /** `0` for the primary button and `1` for a mouse-wheel press. */
  button: number
  /** Whether the authored handler kept this activation from following its destination. */
  readonly defaultPrevented: boolean
  /** Keep an href-bearing shape available for authored selection or another local interaction. */
  preventDefault(): void
}

export interface CanvasDestination {
  href: string
  /** Bypass an installed application router and open the platform destination. */
  external?: boolean
  /** Replace the router history entry for an ordinary primary activation. */
  replace?: boolean
}

interface CanvasPressModifiers {
  altKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  button?: number
}

/** Builds the cancellable event shared by pointer, keyboard, and accessibility activation. */
export function canvasPressEvent(
  point: CanvasPoint,
  surfacePoint: CanvasPoint,
  modifiers: CanvasPressModifiers = {},
): CanvasPressEvent {
  let defaultPrevented = false
  const event = { point, surfacePoint }
  // Keep the two historical coordinate fields as the enumerable payload.
  // Consumers that log or spread an event do not suddenly acquire browser
  // bookkeeping, while direct event access follows the familiar DOM shape.
  Object.defineProperties(event, {
    altKey: { value: modifiers.altKey ?? false, enumerable: false },
    ctrlKey: { value: modifiers.ctrlKey ?? false, enumerable: false },
    metaKey: { value: modifiers.metaKey ?? false, enumerable: false },
    shiftKey: { value: modifiers.shiftKey ?? false, enumerable: false },
    button: { value: modifiers.button ?? 0, enumerable: false },
    defaultPrevented: { get: () => defaultPrevented, enumerable: false },
    preventDefault: {
      value: () => {
        defaultPrevented = true
      },
      enumerable: false,
    },
  })
  return event as CanvasPressEvent
}

export interface CanvasInteractionProps {
  /** Portable discrete activation for closed Canvas geometry. */
  onPress?: (event: CanvasPressEvent) => void
  /** Turns this shape into a destination while leaving its pixels on the Canvas surface. */
  href?: string
  external?: boolean
  replace?: boolean
  /**
   * The shape a person is currently indicating, by whatever means the
   * device has. `undefined` when they stop indicating it.
   *
   * One notion rather than one per input, because a tooltip is one
   * feature and a chart should not carry three implementations of it. A
   * mouse or a pen indicates by hovering; a finger indicates by holding.
   * Both arrive here, and the handler cannot tell which -- deliberately,
   * since the answer never changes what a tooltip does.
   *
   * Hover is not a Web-only idea, which is worth stating because it is
   * easy to assume: React Native's `View` declares the whole W3C pointer
   * set and its payload carries `pointerType` and `offsetX`/`offsetY`,
   * the same as the browser's. A tablet with a trackpad hovers.
   *
   * Keyboard is *not* a source yet, and that is the honest gap. Making
   * one would mean deciding how a shape inside a canvas takes focus
   * without inventing a control nobody can see, which is its own
   * question -- see #26.
   */
  onActiveChange?: (event: CanvasPressEvent | undefined) => void
  /**
   * What this shape is called, which is what makes it reachable at all.
   *
   * An interactive shape is a control, and a control on a canvas is
   * unreachable by every route except a pointer: there is one element,
   * and the shapes inside it are pixels. So a named one is given a real
   * semantic control in the surface's hidden layer -- a button for an
   * action or an anchor for a destination -- and the canvas keeps the drawing.
   *
   * Required for that to happen, and deliberately: a button with no
   * accessible name is announced as "button" and is exactly the invisible
   * control this is meant to avoid. A shape with a handler and no name
   * says so in development rather than being silently pointer-only.
   */
  accessibilityLabel?: string
  /**
   * Groups several painted shapes into one semantic control.
   *
   * A data point or projected 3D object can be made from many paths while
   * still being one thing to a keyboard or screen reader. Shapes sharing
   * this id remain independently hit-testable, but produce one hidden
   * button or link in scene order.
   */
  accessibilityControlId?: string
  disabled?: boolean
}

/** One colour at one position along a gradient, `0` to `1`. */
export interface CanvasGradientStop {
  offset: number
  color: string
}

/**
 * A gradient, in the shape both platforms take.
 *
 * Canvas2D builds one from coordinates and `addColorStop`; Skia takes a
 * `start`/`end` pair with parallel `colors` and `positions` arrays. The two
 * are the same description written differently, so this is the
 * description and each renderer writes it its own way.
 *
 * The coordinates are the shape's own, on both. That is not a choice
 * either: Canvas2D reads them in the current transform, which is the
 * one Hozo set for this node, and Skia reads them in the shape's space.
 *
 * A radial gradient here is one circle, not Canvas2D's two. `r0` and a
 * second centre have no counterpart in Skia, and a portable contract
 * cannot promise what one side cannot draw.
 */
export interface CanvasLinearGradient {
  kind: 'linear'
  from: CanvasPoint
  to: CanvasPoint
  stops: readonly CanvasGradientStop[]
}

export interface CanvasRadialGradient {
  kind: 'radial'
  center: CanvasPoint
  radius: number
  stops: readonly CanvasGradientStop[]
}

/**
 * What a shape can be painted with.
 *
 * A string is a colour, and `'none'` is the absence of paint -- the two
 * meanings the paint props had before gradients existed, unchanged.
 */
export type CanvasPaint = string | CanvasLinearGradient | CanvasRadialGradient

/** Whether a paint is a gradient rather than a colour. */
export function isGradient(
  paint: CanvasPaint | undefined,
): paint is CanvasLinearGradient | CanvasRadialGradient {
  return typeof paint === 'object' && paint !== null
}

/** Portable W3C blend modes backed by both Canvas 2D and Skia. */
export type CanvasBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'

/** One drop-shadow layer, expressed in the scene's own coordinates. */
export interface CanvasShadow {
  offsetX: number
  offsetY: number
  /** Blur radius in CSS pixels (same unit as CSS `drop-shadow` / Canvas 2D `shadowBlur`). */
  blur: number
  color: string
}

/** Resolves a single or multi-layer shadow prop with an optional tint override. */
export function normalizedShadows(
  shadow: CanvasShadow | readonly CanvasShadow[] | undefined,
  shadowColor?: string,
): CanvasShadow[] {
  if (!shadow) return []
  const list = Array.isArray(shadow) ? shadow : [shadow]
  return list.map((layer) => ({
    offsetX: layer.offsetX,
    offsetY: layer.offsetY,
    blur: layer.blur,
    color: shadowColor ?? layer.color,
  }))
}

export interface CanvasPaintProps {
  /** Compiler input. Runtime drawing uses the explicit paint props below. */
  className?: string
  fill?: CanvasPaint
  stroke?: CanvasPaint
  strokeWidth?: number
  strokeDash?: readonly number[]
  opacity?: number
  blendMode?: CanvasBlendMode
  shadow?: CanvasShadow | readonly CanvasShadow[]
  /** Optional tint overriding every shadow layer's default colour. */
  shadowColor?: string
  /** Gaussian blur radius in pixels, matching CSS `filter: blur(Npx)`. */
  blur?: number
  lineCap?: 'butt' | 'round' | 'square'
  lineJoin?: 'bevel' | 'round' | 'miter'
}

/**
 * Whether this paint puts anything on the surface, per channel.
 *
 * Both renderers had these two conditions written out, identically and
 * separately -- Canvas2D in `applyPaint`, Skia in `paintLayers`. Hit
 * testing needs the same answer for a third time, and a hit test that
 * disagrees with the paint is worse than one that refuses: it reports a
 * press on something nobody can see. So the condition is written once and
 * all three read it.
 *
 * The defaults are the platforms' own and agree: an unset `strokeWidth`
 * is 1 in Canvas2D and in Skia, so `?? 1` is not a Hozo policy.
 */
export function paintStrokes(paint: CanvasPaintProps): boolean {
  return paint.stroke !== undefined && paint.stroke !== 'none' && (paint.strokeWidth ?? 1) > 0
}

export function paintFills(paint: CanvasPaintProps): boolean {
  return paint.fill !== 'none' && (paint.fill !== undefined || paint.stroke === undefined)
}

/**
 * The four fields both platforms take, defaulted once.
 *
 * Shared so a face cannot differ between the surfaces for a reason Hozo
 * chose. What it cannot make equal is the face a *system* resolves these
 * to, which is why `fontFamily` is passed through untouched rather than
 * mapped to something clever.
 */
export function textFontSpec(props: TextProps) {
  return {
    fontFamily: props.fontFamily ?? 'sans-serif',
    fontSize: props.fontSize,
    fontStyle: props.fontStyle ?? 'normal',
    fontWeight: props.fontWeight ?? 'normal',
  } as const
}

/** The same four as the CSS shorthand `CanvasRenderingContext2D.font` takes. */
export function cssFontShorthand(props: TextProps): string {
  const font = textFontSpec(props)
  return `${font.fontStyle} ${font.fontWeight} ${font.fontSize}px ${font.fontFamily}`
}

/** Applies `textTransform` before measurement, wrapping, rendering, and hit testing. */
export function transformCanvasText(text: string, transform?: TextProps['textTransform']): string {
  switch (transform) {
    case 'uppercase':
      return text.toUpperCase()
    case 'lowercase':
      return text.toLowerCase()
    case 'capitalize':
      return text.replace(/(^|\s)\S/g, (match) => match.toUpperCase())
    default:
      return text
  }
}

export interface CanvasTextDecorationLine {
  x1: number
  x2: number
  y: number
  color: string
  thickness: number
  dash?: readonly number[]
}

/**
 * Shared decoration segment geometry so Canvas 2D and Skia draw identical
 * underline, overline, and line-through strokes for a measured run.
 */
export function textDecorationSegment(
  props: TextProps,
  lineY: number,
  lineWidth: number,
): CanvasTextDecorationLine | undefined {
  const kind = props.textDecorationLine
  if (!kind || kind === 'none' || lineWidth <= 0) return undefined
  const align = props.textAlign ?? 'left'
  const x1 =
    align === 'center' ? props.x - lineWidth / 2 : align === 'right' ? props.x - lineWidth : props.x
  const thickness = props.textDecorationThickness ?? Math.max(1, props.fontSize / 16)
  if (thickness <= 0) return undefined
  const y =
    kind === 'underline'
      ? lineY + Math.max(1.5, props.fontSize * 0.14)
      : kind === 'line-through'
        ? lineY - props.fontSize * 0.3
        : lineY - props.fontSize * 0.85
  const color =
    props.textDecorationColor ??
    (typeof props.fill === 'string' && props.fill !== 'none' ? props.fill : 'black')
  const dash =
    props.textDecorationStyle === 'dashed'
      ? [thickness * 3, thickness * 2]
      : props.textDecorationStyle === 'dotted'
        ? [thickness, thickness]
        : undefined
  return { x1, x2: x1 + lineWidth, y, color, thickness, dash }
}

export interface CanvasTransform {
  translateX?: number
  translateY?: number
  scaleX?: number
  scaleY?: number
  /** Clockwise degrees. */
  rotate?: number
  /** Horizontal skew in degrees. */
  skewX?: number
  /** Vertical skew in degrees. */
  skewY?: number
  originX?: number
  originY?: number
}

export interface GroupProps {
  /** Compiler input. Runtime drawing uses the explicit opacity/transform props below. */
  className?: string
  children?: ReactNode
  opacity?: number
  blendMode?: CanvasBlendMode
  shadow?: CanvasShadow | readonly CanvasShadow[]
  shadowColor?: string
  blur?: number
  transform?: CanvasTransform
}

export interface RectProps extends CanvasPaintProps, CanvasInteractionProps {
  x?: number
  y?: number
  width: number
  height: number
}

export interface RoundedRectProps extends RectProps {
  radius: number
}

export interface CircleProps extends CanvasPaintProps, CanvasInteractionProps {
  cx: number
  cy: number
  radius: number
}

export interface EllipseProps extends CanvasPaintProps, CanvasInteractionProps {
  cx: number
  cy: number
  radiusX: number
  radiusY: number
}

export interface LineProps extends CanvasPaintProps, CanvasInteractionProps {
  x1: number
  y1: number
  x2: number
  y2: number
}

/**
 * A single line of text, drawn at a baseline.
 *
 * One line, and no wrapping. Neither renderer breaks lines -- Canvas2D's
 * `fillText` and Skia's `Text` both draw a run and stop -- so wrapping
 * would be Hozo's own layout engine rather than a shared contract, and
 * the labels a chart needs are one line each.
 *
 * `x` is the left edge and `y` the alphabetic baseline, which is not a
 * choice so much as the one place the platforms already agreed: it is
 * Skia's only model and Canvas2D's default.
 *
 * The font is named rather than supplied. Skia's `matchFont` resolves a
 * system face from these four fields synchronously, and Canvas2D takes
 * the same four as a CSS shorthand, so nothing has to ship a font file.
 * The cost is that the two may not resolve to the same face: system fonts
 * differ, and a chart that needs identical glyphs on both has to load
 * one, which is outside this contract.
 */
export interface TextProps extends CanvasPaintProps, CanvasInteractionProps {
  text: string
  x: number
  y: number
  /**
   * Required, because the platforms disagree on a default and neither
   * default is a good one -- Canvas2D starts at 10px, which is smaller
   * than any label anybody wants.
   */
  fontSize: number
  fontFamily?: string
  fontStyle?: 'normal' | 'italic'
  fontWeight?:
    | 'normal'
    | 'bold'
    | '100'
    | '200'
    | '300'
    | '400'
    | '500'
    | '600'
    | '700'
    | '800'
    | '900'
  /** Which part of the run sits at `x`. */
  textAlign?: 'left' | 'center' | 'right'
  /**
   * The width to wrap within, in the scene’s own coordinates.
   *
   * Without it a label is one line however long it is, which is what
   * every drawing API does and what nobody wants for a legend. The
   * break opportunities are the shared ones -- spaces, the boundaries
   * around CJK, and the two kinsoku classes -- and the widths are the
   * renderer’s own, so where a line ends can differ between platforms
   * while what is allowed to end it cannot.
   */
  maxWidth?: number
  /**
   * The distance between baselines, as a multiple of `fontSize`.
   *
   * A multiple rather than a length, so a label that changes size
   * keeps its spacing. `y` stays the first baseline, which is where it
   * is with no wrapping at all.
   */
  lineHeight?: number
  /** Case transformation applied consistently to rendering, measurement, and hit testing. */
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize'
  /** Horizontal decoration line drawn relative to each line's baseline. */
  textDecorationLine?: 'none' | 'underline' | 'overline' | 'line-through'
  /** Colour for the decoration line; defaults to the text fill colour. */
  textDecorationColor?: string
  /** Stroke thickness in pixels for the decoration line. */
  textDecorationThickness?: number
  /** Stroke style for the decoration line. */
  textDecorationStyle?: 'solid' | 'dashed' | 'dotted'
  /**
   * That these words are decoration rather than information.
   *
   * Text drawn on a canvas is pixels: no screen reader will ever read it,
   * whatever the surface calls itself. So a surface that draws words and
   * offers only a name has lost them, and `canvasUnreadableText` says so.
   *
   * This is the answer for the case where nothing was lost, and there are
   * two of those. The words may carry no information -- a watermark, a
   * repeated glyph. Or their information may already be exposed
   * elsewhere, which is the commoner one: a label reading "Revenue rose
   * from 3,200 in January to 4,800 in March" covers the drawn "Jan" and
   * "4800" without containing either string, and no test of the text
   * could tell.
   *
   * Both are what "presentational" means in ARIA. The word is not "this
   * is pretty" but "this needs no accessible representation of its own",
   * and a thing already said elsewhere needs none. So marking a covered
   * label `decorative` is the word used correctly rather than a warning
   * suppressed, which is why it is spelled the way the surface's own
   * `decorative` is: the two say the same thing at different scales.
   *
   * The containment check that runs alongside this only catches the
   * literal case -- `accessibilityLabel="Unread: 42"` over a drawn `42`.
   * It is a convenience, not the boundary; semantics are the author's to
   * assert because nothing here can read them.
   */
  decorative?: boolean
}

export interface PathProps extends CanvasPaintProps, CanvasInteractionProps {
  path: string
  fillRule?: 'nonzero' | 'evenodd'
}

/**
 * Indexed triangles in the Canvas coordinate system.
 *
 * This is deliberately triangles rather than a generic polygon mesh: Web
 * Canvas 2D and Skia already agree on that topology, and Three.js can hand
 * projected geometry across without serialising it into SVG path strings.
 * An omitted index array means consecutive triples. Incomplete and invalid
 * triples draw nothing as a unit, so the two renderers cannot disagree by
 * repairing malformed geometry differently.
 *
 * Per-vertex colours are normalized sRGB channels. A numeric representation
 * keeps interpolation independent of whichever CSS colour parser happens to
 * be present, and lets a projected renderer pass colour data without turning
 * every vertex into a string. Texture coordinates use normalized, top-left
 * image space so neither backend leaks its decoded image dimensions into the
 * retained scene.
 */
export interface CanvasVertexColor {
  /** Normalized sRGB red channel. Values outside 0..1 are clamped. */
  r: number
  /** Normalized sRGB green channel. Values outside 0..1 are clamped. */
  g: number
  /** Normalized sRGB blue channel. Values outside 0..1 are clamped. */
  b: number
  /** Optional normalized alpha channel. Values outside 0..1 are clamped. */
  a?: number
}

export type CanvasTextureSource = string | number | { uri?: string; default?: string }
export type CanvasTextureWrap = 'clamp' | 'repeat' | 'mirror'

export interface CanvasMeshTexture {
  source: CanvasTextureSource
  /** One top-left coordinate per vertex. One unit is one image tile. */
  coordinates: readonly CanvasPoint[]
  filter?: 'linear' | 'nearest'
  /** Linear RGB multiplier; alpha is unchanged. Defaults to 1. */
  intensity?: number
  /** Linear-sRGB multipliers, applied before encoding; alpha is unchanged. */
  tint?: { r: number; g: number; b: number }
  /** Default wrapping for both axes. */
  wrap?: CanvasTextureWrap
  /** Horizontal override, matching texture S/U coordinates. */
  wrapX?: CanvasTextureWrap
  /** Vertical override, matching texture T/V coordinates. */
  wrapY?: CanvasTextureWrap
}

export interface TriangleMeshProps extends CanvasInteractionProps {
  /** Compiler input. Runtime drawing uses the explicit fill below. */
  className?: string
  vertices: readonly CanvasPoint[]
  indices?: readonly number[]
  /** One colour per vertex. When present, these replace the uniform fill. */
  colors?: readonly CanvasVertexColor[]
  /** An affine image texture. Vertex colours and textures are not combined yet. */
  texture?: CanvasMeshTexture
  fill?: CanvasPaint
  opacity?: number
}

/** Finite normalized channels, or no colour when a renderer must skip that face. */
export function triangleMeshColor(
  color: CanvasVertexColor | undefined,
): CanvasVertexColor | undefined {
  if (
    !color ||
    ![color.r, color.g, color.b].every(Number.isFinite) ||
    (color.a !== undefined && !Number.isFinite(color.a))
  ) {
    return undefined
  }
  return {
    r: Math.max(0, Math.min(1, color.r)),
    g: Math.max(0, Math.min(1, color.g)),
    b: Math.max(0, Math.min(1, color.b)),
    ...(color.a === undefined ? {} : { a: Math.max(0, Math.min(1, color.a)) }),
  }
}

/** A normalized vertex colour in the syntax Canvas 2D and Skia both accept. */
export function triangleMeshColorCss(color: CanvasVertexColor, alpha = color.a ?? 1): string {
  return `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}, ${alpha})`
}

/** A finite top-left texture coordinate, bounded to one tile when clamped. */
export function triangleMeshTextureCoordinate(
  coordinate: CanvasPoint | undefined,
  wrapX: CanvasTextureWrap = 'clamp',
  wrapY: CanvasTextureWrap = wrapX,
): CanvasPoint | undefined {
  if (
    !coordinate ||
    !Number.isFinite(coordinate.x) ||
    !Number.isFinite(coordinate.y) ||
    (wrapX === 'clamp' && (coordinate.x < 0 || coordinate.x > 1)) ||
    (wrapY === 'clamp' && (coordinate.y < 0 || coordinate.y > 1))
  ) {
    return undefined
  }
  return coordinate
}

/** The resolved per-axis wrapping used by both renderers. */
export function canvasMeshTextureWrap(
  texture: CanvasMeshTexture,
): readonly [CanvasTextureWrap, CanvasTextureWrap] {
  return [texture.wrapX ?? texture.wrap ?? 'clamp', texture.wrapY ?? texture.wrap ?? 'clamp']
}

/** A finite RGB multiplier. Negative light is the same clamped black Three.js displays. */
export function canvasMeshTextureIntensity(texture: CanvasMeshTexture): number | undefined {
  const intensity = texture.intensity ?? 1
  return Number.isFinite(intensity) ? Math.max(0, intensity) : undefined
}

const identityTextureColor = Object.freeze({ r: 1, g: 1, b: 1 })

/** One finite linear-RGB contract for validation and both renderer hosts. */
export function canvasMeshTextureColor(
  texture: CanvasMeshTexture,
): { r: number; g: number; b: number } | undefined {
  const intensity = canvasMeshTextureIntensity(texture)
  if (intensity === 1 && !texture.tint) return identityTextureColor
  const tint = texture.tint ?? { r: 1, g: 1, b: 1 }
  if (intensity === undefined || ![tint.r, tint.g, tint.b].every(Number.isFinite)) return undefined
  const color = {
    r: Math.max(0, tint.r) * intensity,
    g: Math.max(0, tint.g) * intensity,
    b: Math.max(0, tint.b) * intensity,
  }
  return [color.r, color.g, color.b].every(Number.isFinite) ? color : undefined
}

/** The URI a browser can load, absent for a Native-only numeric asset ID. */
export function canvasTextureUri(source: CanvasTextureSource): string | undefined {
  if (typeof source === 'string') return source
  if (typeof source === 'number') return undefined
  return typeof source.uri === 'string'
    ? source.uri
    : typeof source.default === 'string'
      ? source.default
      : undefined
}

/** The complete, valid triangle index stream shared by rendering and hit testing. */
export function triangleMeshIndices(props: TriangleMeshProps): number[] {
  if (props.colors && props.texture) return []
  if (props.texture && !canvasMeshTextureColor(props.texture)) return []
  const source = props.indices ?? props.vertices.map((_, index) => index)
  const result: number[] = []
  for (let offset = 0; offset + 2 < source.length; offset += 3) {
    const a = source[offset]
    const b = source[offset + 1]
    const c = source[offset + 2]
    if (
      a === undefined ||
      b === undefined ||
      c === undefined ||
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      !Number.isInteger(c) ||
      a < 0 ||
      b < 0 ||
      c < 0 ||
      a >= props.vertices.length ||
      b >= props.vertices.length ||
      c >= props.vertices.length
    ) {
      continue
    }
    if (
      props.colors &&
      (!triangleMeshColor(props.colors[a]) ||
        !triangleMeshColor(props.colors[b]) ||
        !triangleMeshColor(props.colors[c]))
    ) {
      continue
    }
    if (props.texture) {
      const [wrapX, wrapY] = canvasMeshTextureWrap(props.texture)
      if (
        !triangleMeshTextureCoordinate(props.texture.coordinates[a], wrapX, wrapY) ||
        !triangleMeshTextureCoordinate(props.texture.coordinates[b], wrapX, wrapY) ||
        !triangleMeshTextureCoordinate(props.texture.coordinates[c], wrapX, wrapY)
      ) {
        continue
      }
    }
    result.push(a, b, c)
  }
  return result
}

export type ClipProps = (
  | { path: string; x?: never; y?: never; width?: never; height?: never }
  | { path?: never; x?: number; y?: number; width: number; height: number }
) & { children?: ReactNode }

type SceneProps<Props> = Omit<Props, keyof CanvasInteractionProps>

export type CanvasLeafNode =
  | { id?: string; kind: 'rect'; props: SceneProps<RectProps> }
  | { id?: string; kind: 'rounded-rect'; props: SceneProps<RoundedRectProps> }
  | { id?: string; kind: 'circle'; props: SceneProps<CircleProps> }
  | { id?: string; kind: 'ellipse'; props: SceneProps<EllipseProps> }
  | { id?: string; kind: 'line'; props: SceneProps<LineProps> }
  | { id?: string; kind: 'text'; props: SceneProps<TextProps> }
  | { id?: string; kind: 'path'; props: SceneProps<PathProps> }
  | { id?: string; kind: 'triangle-mesh'; props: SceneProps<TriangleMeshProps> }

export type CanvasSceneNode =
  | CanvasLeafNode
  | {
      id?: string
      kind: 'group'
      props: Omit<GroupProps, 'children'>
      children: readonly CanvasSceneNode[]
    }
  | {
      id?: string
      kind: 'clip'
      props: Omit<ClipProps, 'children'>
      children: readonly CanvasSceneNode[]
    }

export type CanvasScene = readonly CanvasSceneNode[]

type FlatNode =
  | CanvasLeafNode
  | { kind: 'group'; props: Omit<GroupProps, 'children'> }
  | { kind: 'clip'; props: Omit<ClipProps, 'children'> }

interface StoredNode {
  id: string
  parentId?: string
  order: number
  node: FlatNode
}

class CanvasInteractionStore {
  readonly #handlers = new Map<string, (event: CanvasPressEvent) => void>()
  readonly #labels = new Map<string, string>()
  readonly #destinations = new Map<string, CanvasDestination>()
  readonly #controlIds = new Map<string, string>()
  readonly #listeners = new Set<() => void>()
  #version = 0

  get version() {
    return this.#version
  }

  subscribe(listener: () => void) {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  set(
    id: string,
    handler: ((event: CanvasPressEvent) => void) | undefined,
    label: string | undefined,
    destination: CanvasDestination | undefined,
    controlId: string | undefined,
  ) {
    const previousHas = this.has(id)
    const previousLabel = this.#labels.get(id)
    const previousDestination = this.#destinations.get(id)
    const previousControlId = this.#controlIds.get(id)
    if (handler === undefined) this.#handlers.delete(id)
    else this.#handlers.set(id, handler)
    if (label === undefined) this.#labels.delete(id)
    else this.#labels.set(id, label)
    if (destination === undefined) this.#destinations.delete(id)
    else this.#destinations.set(id, destination)
    if (controlId === undefined) this.#controlIds.delete(id)
    else this.#controlIds.set(id, controlId)
    if (
      previousHas !== this.has(id) ||
      previousLabel !== label ||
      previousDestination?.href !== destination?.href ||
      previousDestination?.external !== destination?.external ||
      previousDestination?.replace !== destination?.replace ||
      previousControlId !== controlId
    ) {
      this.#emit()
    }
  }

  label(id: string) {
    return this.#labels.get(id)
  }

  controlId(id: string) {
    return this.#controlIds.get(id) ?? id
  }

  remove(id: string) {
    const hadInteraction = this.has(id)
    this.#handlers.delete(id)
    this.#labels.delete(id)
    this.#destinations.delete(id)
    this.#controlIds.delete(id)
    if (hadInteraction) this.#emit()
  }

  has(id: string) {
    return this.#handlers.has(id) || this.#destinations.has(id)
  }

  press(id: string, event: CanvasPressEvent) {
    this.#handlers.get(id)?.(event)
  }

  destination(id: string) {
    return this.#destinations.get(id)
  }

  #emit() {
    this.#version += 1
    for (const listener of this.#listeners) listener()
  }
}

/**
 * Which shape is currently indicated, and who to tell when that changes.
 *
 * The active id lives here rather than in each surface because it is one
 * fact about the scene: two pointers cannot indicate two different shapes
 * and both be right, and a tooltip that believed otherwise would show
 * two.
 */
class CanvasActiveStore {
  readonly #handlers = new Map<string, (event: CanvasPressEvent | undefined) => void>()
  readonly #controlIds = new Map<string, string>()
  #activeId: string | undefined

  set(id: string, handler: (event: CanvasPressEvent | undefined) => void, controlId?: string) {
    this.#handlers.set(id, handler)
    if (controlId === undefined) this.#controlIds.delete(id)
    else this.#controlIds.set(id, controlId)
  }

  remove(id: string) {
    this.#handlers.delete(id)
    this.#controlIds.delete(id)
    // A shape that unmounts while indicated leaves nothing to be
    // indicated, and the handler it would have been told through is the
    // one that just went away.
    if (this.#activeId === id) this.#activeId = undefined
  }

  has(id: string) {
    return this.#handlers.has(id)
  }

  get activeId() {
    return this.#activeId
  }

  /**
   * Moves the indication, telling the shape that lost it and the one that
   * gained it, in that order.
   *
   * Nothing happens when the target has not changed, so a pointer moving
   * across one shape reports once rather than once per pixel -- which is
   * what makes this usable from `onPointerMove` at all.
   */
  activate(id: string | undefined, event: CanvasPressEvent | undefined) {
    if (this.#activeId === id) return
    const previous = this.#activeId
    const previousControl =
      previous === undefined ? undefined : (this.#controlIds.get(previous) ?? previous)
    const nextControl = id === undefined ? undefined : (this.#controlIds.get(id) ?? id)
    this.#activeId = id
    // The pointer crossed a paint boundary inside one semantic object. Keep
    // the current handler aligned with the topmost shape, but do not report a
    // leave and re-entry for a transition the user cannot perceive.
    if (previousControl === nextControl) return
    if (previous !== undefined) this.#handlers.get(previous)?.(undefined)
    if (id !== undefined && event !== undefined) this.#handlers.get(id)?.(event)
  }
}

function sceneValueEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sceneValueEqual(value, right[index]))
    )
  }
  const leftRecord = left as Record<string, unknown>
  const rightRecord = right as Record<string, unknown>
  const leftKeys = Object.keys(leftRecord)
  const rightKeys = Object.keys(rightRecord)
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key) => key in rightRecord && sceneValueEqual(leftRecord[key], rightRecord[key]),
    )
  )
}

function flatNodeEqual(left: FlatNode, right: FlatNode) {
  return left.kind === right.kind && sceneValueEqual(left.props, right.props)
}

/** A small platform-neutral retained scene. It is deliberately not Hozo's semantic/SVG IR. */
export class CanvasSceneStore {
  readonly #nodes = new Map<string, StoredNode>()
  readonly #listeners = new Set<() => void>()
  #nextOrder = 0
  #version = 0

  get version() {
    return this.#version
  }

  subscribe(listener: () => void) {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  upsert(id: string, parentId: string | undefined, node: FlatNode) {
    const previous = this.#nodes.get(id)
    if (previous && previous.parentId === parentId && flatNodeEqual(previous.node, node)) return
    this.#nodes.set(id, {
      id,
      parentId,
      order: previous?.order ?? this.#nextOrder++,
      node,
    })
    this.#emit()
  }

  remove(id: string) {
    if (!this.#nodes.delete(id)) return
    this.#emit()
  }

  snapshot(): CanvasScene {
    const childrenByParent = new Map<string | undefined, StoredNode[]>()
    for (const stored of this.#nodes.values()) {
      const siblings = childrenByParent.get(stored.parentId) ?? []
      siblings.push(stored)
      childrenByParent.set(stored.parentId, siblings)
    }
    for (const siblings of childrenByParent.values()) {
      siblings.sort((a, b) => a.order - b.order)
    }

    const build = (parentId: string | undefined, ancestors: Set<string>): CanvasSceneNode[] => {
      const result: CanvasSceneNode[] = []
      for (const stored of childrenByParent.get(parentId) ?? []) {
        // A malformed custom renderer cannot turn a parent cycle into an
        // infinite traversal. The public marker components never create one.
        if (ancestors.has(stored.id)) continue
        if (stored.node.kind === 'group' || stored.node.kind === 'clip') {
          const nextAncestors = new Set(ancestors).add(stored.id)
          result.push({
            ...stored.node,
            id: stored.id,
            children: build(stored.id, nextAncestors),
          } as CanvasSceneNode)
        } else {
          result.push({ ...stored.node, id: stored.id })
        }
      }
      return result
    }

    return build(undefined, new Set())
  }

  #emit() {
    this.#version += 1
    for (const listener of this.#listeners) listener()
  }
}

interface SceneContextValue {
  store: CanvasSceneStore
  interactions: CanvasInteractionStore
  active: CanvasActiveStore
  parentId?: string
}

const SceneContext = createContext<SceneContextValue | undefined>(undefined)
const useIsoLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

function useSceneNode(node: FlatNode) {
  const context = useContext(SceneContext)
  const id = useId()
  if (!context) {
    throw new Error('Canvas shapes must be rendered inside <Canvas>.')
  }

  useIsoLayoutEffect(() => () => context.store.remove(id), [context.store, id])
  useIsoLayoutEffect(() => {
    context.store.upsert(id, context.parentId, node)
  }, [context.store, context.parentId, id, node])
  return {
    store: context.store,
    interactions: context.interactions,
    active: context.active,
    id,
  }
}

function interactiveLeaf<P extends CanvasInteractionProps>(
  // Every leaf kind, which it did not used to be. The list was spelled out
  // while it meant something -- first the four closed shapes, then lines,
  // then paths -- and the plain leaf beside it was for the shapes the hit
  // test could not answer for. Text was the last of those, so the
  // distinction and the plain `leaf` went with it.
  kind: CanvasLeafNode['kind'],
) {
  const Component = ({
    onPress,
    onActiveChange,
    accessibilityLabel,
    accessibilityControlId,
    disabled,
    href,
    external,
    replace,
    ...props
  }: P) => {
    // Not memoised. `props` is a rest object, new on every render, so a
    // memo keyed on it recomputed every time -- the cost of a hook with
    // none of the saving, on every shape in the scene.
    const node = { kind, props } as unknown as FlatNode
    const context = useSceneNode(node)
    useIsoLayoutEffect(() => {
      if ((!onPress && !href) || disabled) {
        context.interactions.remove(context.id)
        return
      }
      context.interactions.set(
        context.id,
        onPress,
        accessibilityLabel,
        href === undefined ? undefined : { href, external, replace },
        accessibilityControlId,
      )
      return () => context.interactions.remove(context.id)
    }, [
      context.interactions,
      context.id,
      onPress,
      accessibilityLabel,
      accessibilityControlId,
      disabled,
      href,
      external,
      replace,
    ])
    useIsoLayoutEffect(() => {
      if (!onActiveChange || disabled) {
        context.active.remove(context.id)
        return
      }
      context.active.set(context.id, onActiveChange, accessibilityControlId)
    }, [context.active, context.id, onActiveChange, accessibilityControlId, disabled])
    // Removed only with the shape. A new handler replaces the last one: taking
    // the shape out in between forgot that it was the active one, so a handler
    // written inline, whose own state change renders it again, was never told
    // that the shape stopped being active.
    useIsoLayoutEffect(() => () => context.active.remove(context.id), [context.active, context.id])
    return null
  }
  Component.displayName = `Canvas.${kind}`
  return Component
}

export const Rect = interactiveLeaf<RectProps>('rect')
export const RoundedRect = interactiveLeaf<RoundedRectProps>('rounded-rect')
export const Circle = interactiveLeaf<CircleProps>('circle')
export const Ellipse = interactiveLeaf<EllipseProps>('ellipse')
export const Line = interactiveLeaf<LineProps>('line')
// Text is not interactive: its region is a run of glyphs, and neither
// renderer offers a containment test for one. `Path` is, now that each
// surface answers for its own -- see `CanvasPathHitTest`.
export const Text = interactiveLeaf<TextProps>('text')
export const Path = interactiveLeaf<PathProps>('path')
export const TriangleMesh = interactiveLeaf<TriangleMeshProps>('triangle-mesh')

export function Group({ children, className: _className, ...props }: GroupProps) {
  // A rest object is new on every render; see `interactiveLeaf`.
  const node = { kind: 'group' as const, props }
  const context = useSceneNode(node)
  return (
    <SceneContext.Provider
      value={{
        store: context.store,
        interactions: context.interactions,
        active: context.active,
        parentId: context.id,
      }}
    >
      {children}
    </SceneContext.Provider>
  )
}

export function Clip({ children, ...props }: ClipProps) {
  // A rest object is new on every render; see `interactiveLeaf`.
  const node = { kind: 'clip' as const, props }
  const context = useSceneNode(node)
  return (
    <SceneContext.Provider
      value={{
        store: context.store,
        interactions: context.interactions,
        active: context.active,
        parentId: context.id,
      }}
    >
      {children}
    </SceneContext.Provider>
  )
}

/**
 * A cache that forgets, because the things it holds are not a fixed set.
 *
 * Fonts are: a chart uses a handful of specs and reuses them, so an
 * unbounded map is fine there. Paths are not. A line chart that animates
 * builds a new `d` string every frame, and each one parsed by `Path2D`
 * or by `MakeFromSVGString` was kept for the life of the process -- the
 * exact workload #154 describes as Canvas mode's reason to exist.
 *
 * Least-recently-used, by the oldest insertion, which a `Map` gives for
 * free: its iteration order is insertion order, so the first key is the
 * oldest. Re-inserting on a hit is what makes "oldest insertion" mean
 * "least recently used".
 *
 * The bound is generous rather than tuned. A frame draws every path it
 * has, so anything smaller than one frame's worth of paths would evict
 * entries it is about to need; anything larger only delays the same
 * behaviour.
 */
export class BoundedCache<Value> {
  readonly #entries = new Map<string, Value>()
  readonly #limit: number

  constructor(limit: number) {
    this.#limit = limit
  }

  get size() {
    return this.#entries.size
  }

  get(key: string): Value | undefined {
    const value = this.#entries.get(key)
    if (value === undefined) return undefined
    this.#entries.delete(key)
    this.#entries.set(key, value)
    return value
  }

  set(key: string, value: Value) {
    this.#entries.delete(key)
    this.#entries.set(key, value)
    while (this.#entries.size > this.#limit) {
      const oldest = this.#entries.keys().next().value
      if (oldest === undefined) break
      this.#entries.delete(oldest)
    }
  }
}

/**
 * The compiler's proof that every shape was handled.
 *
 * Three places switch on `kind` -- the two renderers and the hit test --
 * and none of them was checked. Adding a kind to `CanvasLeafNode`
 * produced no error in any of them, verified by adding one: zero
 * diagnostics, because `drawNode` returns `void` so a missing case falls
 * through, `renderNode` returns `ReactNode` and `undefined` is a valid
 * one, and `pointInNode`'s caller takes its result as a condition. A
 * shape whose renderer was forgotten drew nothing, refused every press,
 * and said nothing about either.
 *
 * The parameter typed `never` is what fixes that: reaching it with a kind
 * still in the union is a compile error naming the kind. At run time it
 * warns rather than throws -- the type has already made this unreachable
 * from TypeScript, and a hand-built scene from JavaScript should lose one
 * shape rather than the whole chart.
 */
export function unhandledShape(node: never, where: string): undefined {
  const kind = (node as { kind?: unknown }).kind
  console.warn(`[hozo] ${where} has no case for a Canvas ${String(kind)}, so it does nothing.`)
  return undefined
}

export interface CanvasControl {
  id: string
  label: string
  destination?: CanvasDestination
}

/**
 * The named interactive shapes, in the order they were drawn.
 *
 * Scene order and not registration order, so the tab order a keyboard
 * walks is the order an eye reads. The registry knows the handlers; only
 * the scene knows where they sit.
 *
 * Unnamed ones are left out and reported instead. A `<button>` with no
 * accessible name is announced as "button" and is the invisible control
 * this whole route exists to avoid, so the shape stays pointer-only and
 * says so rather than becoming one.
 */
const warned = new Set<string>()

export function canvasControls(
  scene: CanvasScene,
  interactions: CanvasInteractionStore,
  warn?: (message: string) => void,
): CanvasControl[] {
  const found: CanvasControl[] = []
  const represented = new Set<string>()
  const walk = (nodes: CanvasScene) => {
    for (const node of nodes) {
      if (node.id !== undefined && interactions.has(node.id)) {
        const controlId = interactions.controlId(node.id)
        if (represented.has(controlId)) continue
        represented.add(controlId)
        const label = interactions.label(node.id)
        if (label === undefined) {
          // Once per shape, not once per render: `useId` is stable for
          // the life of the component, and a redraw is not new news.
          if (!warned.has(node.id)) {
            warned.add(node.id)
            warn?.(
              `an interactive Canvas ${node.kind} has no accessibilityLabel, so it can only be ` +
                'reached with a pointer. Name it to give it a keyboard control.',
            )
          }
        } else {
          found.push({ id: node.id, label, destination: interactions.destination(node.id) })
        }
      }
      if (node.kind === 'group' || node.kind === 'clip') walk(node.children)
    }
  }
  walk(scene)
  return found
}

const reportedLosses = new Set<string>()

/**
 * The drawn words a person using a screen reader will never get.
 *
 * Canvas text is pixels. Unlike SVG, where the fix was a role that stops
 * hiding the children, there is nothing here to expose -- so `role="img"`
 * on a Canvas is right, and the defect is not the role but the silence.
 *
 * Four things mean nothing was lost, and each is the author saying
 * something different rather than the same suppression spelled four ways:
 *
 *   - an `accessibleFallback`: "the content is here". The fix, and the
 *     only one that supplies the data. Whether it really contains it is
 *     not checkable from here, and presence is the honest signal.
 *   - `decorative` on the surface: "this drawing carries no information".
 *   - `decorative` on the text: "these words are decoration".
 *   - the words being in the name already.
 *
 * Returns what is lost rather than a boolean, so a caller can say which
 * words rather than that some exist.
 */
export function canvasUnreadableText(scene: CanvasScene, accessibleName?: string): string[] {
  const name = (accessibleName ?? '').toLowerCase()
  const lost: string[] = []
  const walk = (nodes: CanvasScene) => {
    for (const node of nodes) {
      if (node.kind === 'group' || node.kind === 'clip') {
        walk(node.children)
        continue
      }
      if (node.kind !== 'text' || node.props.decorative) continue
      const text = node.props.text.trim()
      if (text !== '' && !name.includes(text.toLowerCase())) lost.push(text)
    }
  }
  walk(scene)
  return lost
}

/**
 * Says it once per surface per distinct loss.
 *
 * Not once ever: a chart whose labels change has lost different words and
 * that is news. Not once per render either -- a redraw is not.
 */
export function reportUnreadableText(lost: string[], warn: (message: string) => void) {
  if (lost.length === 0) return
  const key = lost.join('\u0000')
  if (reportedLosses.has(key)) return
  reportedLosses.add(key)
  const shown = lost.slice(0, 3).join('", "')
  const rest = lost.length > 3 ? ` and ${lost.length - 3} more` : ''
  warn(
    `this Canvas draws words no screen reader can read -- "${shown}"${rest}. Canvas text is ` +
      'pixels, and the accessibilityLabel on the surface does not contain them. Pass an ' +
      'accessibleFallback with the same information -- a table, a list, a paragraph -- or mark ' +
      'the text decorative if it carries none.',
  )
}

/** Shared by the Web and Native roots; `collector` executes arbitrary React composition. */
export function useCanvasScene(children: ReactNode) {
  const storeRef = useRef<CanvasSceneStore | null>(null)
  if (!storeRef.current) storeRef.current = new CanvasSceneStore()
  const store = storeRef.current
  const interactionStoreRef = useRef<CanvasInteractionStore | null>(null)
  if (!interactionStoreRef.current) interactionStoreRef.current = new CanvasInteractionStore()
  const interactions = interactionStoreRef.current
  const activeStoreRef = useRef<CanvasActiveStore | null>(null)
  if (!activeStoreRef.current) activeStoreRef.current = new CanvasActiveStore()
  const active = activeStoreRef.current
  const [revision, setRevision] = useState(store.version)
  const [interactionRevision, setInteractionRevision] = useState(interactions.version)

  useIsoLayoutEffect(() => {
    setRevision(store.version)
    return store.subscribe(() => setRevision(store.version))
  }, [store])
  useIsoLayoutEffect(() => {
    setInteractionRevision(interactions.version)
    return interactions.subscribe(() => setInteractionRevision(interactions.version))
  }, [interactions])

  const rootContext = useMemo(
    () => ({ store, interactions, active }),
    [store, interactions, active],
  )
  const collector = useMemo(
    () => <SceneContext.Provider value={rootContext}>{children}</SceneContext.Provider>,
    [rootContext, children],
  )

  // A shape is worth hit testing if either handler is on it. Without the
  // second half a hover-only shape would never be found, and `onActiveChange`
  // would be a prop that type-checks and never fires.
  const isInteractive = useCallback(
    (id: string) => interactions.has(id) || active.has(id),
    [interactions, active],
  )
  const press = useCallback(
    (id: string, event: CanvasPressEvent) => {
      interactions.press(id, event)
      return event.defaultPrevented ? undefined : interactions.destination(id)
    },
    [interactions],
  )
  const activate = useCallback(
    (id: string | undefined, event: CanvasPressEvent | undefined) => active.activate(id, event),
    [active],
  )

  return {
    // `revision` is read by nothing, and that is the point of it: a
    // counter the store bumps, whose only job is to invalidate this
    // snapshot. `biome check --unsafe` removed it once, and every hover
    // and press test in this package failed with nothing under the
    // pointer, because the scene never refreshed.
    // biome-ignore lint/correctness/useExhaustiveDependencies: it is what invalidates the snapshot
    scene: useMemo(() => store.snapshot(), [store, revision]),
    // A scene revision redraws the platform surface, but must not rerender
    // every marker just because the root observed it. Stable provider value
    // and element identity keep large scenes from doing that second pass.
    collector,
    isInteractive,
    press,
    activate,
    interactions,
    interactionRevision,
  }
}
