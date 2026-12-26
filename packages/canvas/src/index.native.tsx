import { activateHozoNavigation, useHozoNavigation } from '@hozo/engine/navigation'
import {
  type CanvasRef,
  type DrawingNodeProps,
  FillType,
  FilterMode,
  matchFont,
  Skia,
  Blur as SkiaBlur,
  Canvas as SkiaCanvas,
  Circle as SkiaCircle,
  ColorMatrix as SkiaColorMatrix,
  DashPathEffect as SkiaDashPathEffect,
  Group as SkiaGroup,
  ImageShader as SkiaImageShader,
  Line as SkiaLine,
  LinearGradient as SkiaLinearGradient,
  LinearToSRGBGamma as SkiaLinearToSRGBGamma,
  Oval as SkiaOval,
  Path as SkiaPath,
  RadialGradient as SkiaRadialGradient,
  Rect as SkiaRect,
  RoundedRect as SkiaRoundedRect,
  Shadow as SkiaShadow,
  SRGBToLinearGamma as SkiaSRGBToLinearGamma,
  Text as SkiaText,
  Vertices as SkiaVertices,
  type Transforms3d,
  useImage,
} from '@shopify/react-native-skia'
import { type ComponentType, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Linking,
  PixelRatio,
  type PointerEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native'

import { type CanvasAccessibilityProps, canvasAccessibilityMode } from './accessibility.ts'
import {
  type CanvasPoint,
  type CanvasTextMetrics,
  canvasNodePoint,
  hitTestCanvas,
} from './hit-test.ts'
import {
  BoundedCache,
  type CanvasBlendMode,
  type CanvasPaint,
  type CanvasPaintProps,
  type CanvasScene,
  type CanvasSceneNode,
  type CanvasShadow,
  Text as CanvasText,
  type CanvasTextureWrap,
  type CanvasTransform,
  Circle,
  Clip,
  type ClipProps,
  canvasControls,
  canvasMeshTextureColor,
  canvasMeshTextureWrap,
  canvasPressEvent,
  canvasUnreadableText,
  Ellipse,
  Group,
  isGradient,
  Line,
  normalizedShadows,
  Path,
  paintFills,
  paintStrokes,
  Rect,
  RoundedRect,
  reportUnreadableText,
  type TextProps,
  TriangleMesh,
  textDecorationSegment,
  textFontSpec,
  transformCanvasText,
  triangleMeshColor,
  triangleMeshColorCss,
  triangleMeshIndices,
  triangleMeshTextureCoordinate,
  unhandledShape,
  useCanvasScene,
} from './scene.tsx'
import { textLines, wrapText } from './wrap-text.ts'

export type { CanvasAccessibilityProps, CanvasAccessibleFallback } from './accessibility.ts'
export {
  type CanvasHitTestResult,
  type CanvasHitTestViewport,
  type CanvasPathHitTest,
  type CanvasPoint,
  type CanvasRendererQueries,
  type CanvasTextMeasure,
  type CanvasTextMetrics,
  hitTestCanvas,
} from './hit-test.ts'
export type {
  CanvasBlendMode,
  CanvasDestination,
  CanvasInteractionProps,
  CanvasMeshTexture,
  CanvasPaintProps,
  CanvasPressEvent,
  CanvasScene,
  CanvasSceneNode,
  CanvasShadow,
  CanvasTextureSource,
  CanvasTextureWrap,
  CanvasTransform,
  CircleProps,
  ClipProps,
  EllipseProps,
  GroupProps,
  LineProps,
  PathProps,
  RectProps,
  RoundedRectProps,
  TriangleMeshProps,
} from './scene.tsx'
export { CanvasSceneStore } from './scene.tsx'
export type { CanvasViewport } from './viewport.ts'
// The rule on its own, for a caller with a measurement of its own --
// one that already knows its metrics, or is laying out for a font it
// will load later.
export { textLines, wrapText } from './wrap-text.ts'

export type CanvasProps = CanvasAccessibilityProps & {
  children?: ReactNode
  className?: string
  onSizeChange?: (size: CanvasSize) => void
  /** Web-only viewport and document visibility callback. Unused on React Native. */
  onVisibilityChange?: (visible: boolean) => void
  style?: StyleProp<ViewStyle>
  width?: number
  height?: number
  viewBox?: readonly [x: number, y: number, width: number, height: number]
  fit?: 'contain' | 'stretch'
  /** The Web's ring around the shape the keyboard has reached. Nothing here. */
  focusRing?: boolean
  testID?: string
}

export interface CanvasSize {
  width: number
  height: number
  pixelRatio: number
}

function skiaBlendMode(mode?: CanvasBlendMode): DrawingNodeProps['blendMode'] {
  switch (mode) {
    case undefined:
      return undefined
    case 'normal':
      return 'srcOver'
    case 'color-dodge':
      return 'colorDodge'
    case 'color-burn':
      return 'colorBurn'
    case 'hard-light':
      return 'hardLight'
    case 'soft-light':
      return 'softLight'
    default:
      return mode
  }
}

function transformFor(transform?: CanvasTransform): Transforms3d | undefined {
  if (!transform) return undefined
  // `Transforms3d` and not `Record<string, number>[]`: Skia's type is a
  // union of one-key objects, and the loose annotation is what let this
  // compile against a stub that checked nothing.
  const result: Transforms3d = []
  if (transform.translateX) result.push({ translateX: transform.translateX })
  if (transform.translateY) result.push({ translateY: transform.translateY })
  if (transform.rotate) result.push({ rotate: (transform.rotate * Math.PI) / 180 })
  if (transform.scaleX !== undefined) result.push({ scaleX: transform.scaleX })
  if (transform.scaleY !== undefined) result.push({ scaleY: transform.scaleY })
  if (transform.skewX) result.push({ skewX: (transform.skewX * Math.PI) / 180 })
  if (transform.skewY) result.push({ skewY: (transform.skewY * Math.PI) / 180 })
  return result
}

type TriangleMeshNode = Extract<CanvasSceneNode, { kind: 'triangle-mesh' }>

function NativeTriangleMesh({ node }: { node: TriangleMeshNode }) {
  const texture = node.props.texture
  const [wrapX, wrapY]: readonly [CanvasTextureWrap, CanvasTextureWrap] = texture
    ? canvasMeshTextureWrap(texture)
    : ['clamp', 'clamp']
  const source = texture?.source
  const nativeSource =
    typeof source === 'string' || typeof source === 'number'
      ? source
      : typeof source?.uri === 'string'
        ? source.uri
        : source?.default
  const image = useImage(nativeSource)
  const indices = triangleMeshIndices(node.props)
  const tint = texture ? canvasMeshTextureColor(texture) : { r: 1, g: 1, b: 1 }
  if (
    indices.length === 0 ||
    node.props.fill === 'none' ||
    (texture && (!image || tint === undefined))
  )
    return null
  const color = tint ?? { r: 1, g: 1, b: 1 }
  const colors = node.props.colors?.map((color) => {
    const normalized = triangleMeshColor(color)
    return normalized ? triangleMeshColorCss(normalized) : 'rgba(0, 0, 0, 0)'
  })
  const textures =
    texture && image
      ? texture.coordinates.map((coordinate) => {
          const normalized = triangleMeshTextureCoordinate(coordinate, wrapX, wrapY)
          return normalized
            ? { x: normalized.x * image.width(), y: normalized.y * image.height() }
            : { x: 0, y: 0 }
        })
      : undefined
  return (
    <SkiaVertices
      mode="triangles"
      vertices={[...node.props.vertices]}
      indices={indices}
      textures={textures}
      colors={colors}
      color={colors || texture ? undefined : colorFor(node.props.fill, 'black')}
      opacity={node.props.opacity}
    >
      {texture && image ? (
        <>
          <SkiaImageShader
            image={image}
            fit="none"
            tx={wrapX}
            ty={wrapY}
            sampling={{
              filter: texture.filter === 'nearest' ? FilterMode.Nearest : FilterMode.Linear,
            }}
          />
          {color.r !== 1 || color.g !== 1 || color.b !== 1 ? (
            <SkiaLinearToSRGBGamma>
              <SkiaColorMatrix
                matrix={[
                  color.r,
                  0,
                  0,
                  0,
                  0,
                  0,
                  color.g,
                  0,
                  0,
                  0,
                  0,
                  0,
                  color.b,
                  0,
                  0,
                  0,
                  0,
                  0,
                  1,
                  0,
                ]}
              >
                <SkiaSRGBToLinearGamma />
              </SkiaColorMatrix>
            </SkiaLinearToSRGBGamma>
          ) : null}
        </>
      ) : colors ? null : (
        gradientShader(node.props.fill as CanvasPaint)
      )}
    </SkiaVertices>
  )
}

/**
 * One Skia element per painted channel, since Skia paints one at a time.
 *
 * Generic over the shape rather than typed `typeof SkiaRect` with the
 * geometry as `Record<string, unknown>`. That signature erased every
 * geometry prop, so nothing checked that a `Circle` was handed `cx`/`cy`
 * or a `Line` its two points -- and the hand-written module stub this
 * package used to carry declared every component as
 * `ComponentType<Record<string, unknown>>`, so nothing checked the paint
 * props either. Against Skia's own types, with the geometry kept, both are
 * checked.
 */
/**
 * Containment answered by the same engine that draws the path.
 *
 * Skia parses an SVG path string into an `SkPath`, so the result is
 * cached by that string and by the fill rule -- a pointer moving across a
 * chart would otherwise reparse every path on every frame, and
 * `setFillType` mutates the path rather than returning a new one, so the
 * two rules cannot share an entry.
 *
 * Module level rather than per surface, like `fonts`: a path string means
 * the same shape wherever it is drawn.
 */
const parsedPaths = new BoundedCache<ReturnType<typeof Skia.Path.MakeFromSVGString>>(256)
const pathHitTest = (path: string, fillRule: 'nonzero' | 'evenodd', point: CanvasPoint) => {
  const key = `${fillRule}:${path}`
  let parsed = parsedPaths.get(key)
  if (parsed === undefined) {
    parsed = Skia.Path.MakeFromSVGString(path)
    parsed?.setFillType(fillRule === 'evenodd' ? FillType.EvenOdd : FillType.Winding)
    parsedPaths.set(key, parsed)
  }
  // A path Skia could not parse contains nothing, which is the same
  // answer the Web surface gives for one `Path2D` rejects.
  return parsed?.contains(point.x, point.y) ?? false
}

/**
 * The system face for a font spec, resolved once per spec.
 *
 * `matchFont` walks the platform's font manager, so calling it per text
 * node per frame would put that walk on every redraw. Keyed by the four
 * fields rather than by object identity, since the spec is rebuilt each
 * render.
 */
const fonts = new Map<string, ReturnType<typeof matchFont>>()
function fontFor(props: TextProps) {
  const spec = textFontSpec(props)
  const key = `${spec.fontStyle} ${spec.fontWeight} ${spec.fontSize} ${spec.fontFamily}`
  let font = fonts.get(key)
  if (!font) {
    font = matchFont(spec)
    fonts.set(key, font)
  }
  return font
}

/**
 * Where the run starts, given which part of it sits at `x`.
 *
 * Skia's `Text` draws from the left and has no alignment of its own, so
 * this measures. Canvas2D does not measure here -- it is told
 * `textAlign` and aligns against its own metrics, which is the only
 * measurement that can agree with what it rasterises. Two mechanisms for
 * one contract, because each renderer's metrics are its own.
 */
function alignedX(props: TextProps, font: ReturnType<typeof matchFont>) {
  const align = props.textAlign ?? 'left'
  if (align === 'left') return props.x
  const width = font.measureText(props.text).width
  return align === 'center' ? props.x - width / 2 : props.x - width
}

/**
 * A gradient as Skia takes it: a shader element inside the shape.
 *
 * The other half of the same description Canvas2D builds with
 * `createLinearGradient`. Skia wants two parallel arrays where the
 * browser wants a call per stop, so the stops are unzipped here and
 * nowhere else.
 */
function gradientShader(paint: CanvasPaint) {
  if (!isGradient(paint)) return null
  const colors = paint.stops.map((stop) => stop.color)
  const positions = paint.stops.map((stop) => stop.offset)
  return paint.kind === 'linear' ? (
    <SkiaLinearGradient start={paint.from} end={paint.to} colors={colors} positions={positions} />
  ) : (
    <SkiaRadialGradient c={paint.center} r={paint.radius} colors={colors} positions={positions} />
  )
}

/** The colour Skia is given when the paint is a gradient instead. */
function colorFor(paint: CanvasPaint | undefined, fallback?: string) {
  // A shape carrying a shader ignores its colour, but the prop is
  // required, so it gets one that says nothing rather than one that
  // would show if the shader ever failed to attach.
  if (isGradient(paint)) return 'black'
  return paint ?? fallback
}
/**
 * The lines a label would be broken into at a given width.
 *
 * The same rule `maxWidth` follows, for a caller doing its own layout:
 * sizing a card around a legend, deciding how tall a row has to be,
 * placing something under the last line. Withholding it would leave
 * those to a guess, which is what this package did with the
 * measurement until it stopped.
 *
 * `undefined` where there is no renderer to measure with, as
 * `measureCanvasText` is and for the same reason.
 */
export function wrapCanvasText(props: TextProps, maxWidth: number): string[] | undefined {
  const font = fontFor(props)
  return wrapText(
    transformCanvasText(props.text, props.textTransform),
    maxWidth,
    (run) => font.measureText(run).width,
  )
}

/**
 * What a label will occupy, for a caller placing something against it.
 *
 * Skia's `measureText` returns a rect whose origin is the baseline, so
 * its `y` is the ascent negated and `y + height` is the descent. Ink
 * again, and the same font object the renderer draws with -- a second
 * face resolved separately could measure a different width.
 *
 * Optional to match the Web signature, where there may be no DOM to
 * measure with. Native always has a font manager, so this side always
 * answers; one shape for one API rather than two a caller has to know
 * apart.
 */
export function measureCanvasText(props: TextProps): CanvasTextMetrics | undefined {
  const bounds = fontFor(props).measureText(transformCanvasText(props.text, props.textTransform))
  return { width: bounds.width, ascent: -bounds.y, descent: bounds.y + bounds.height }
}

/** Always defined here, and the hit test wants a total function. */
const measureText = (props: TextProps): CanvasTextMetrics =>
  measureCanvasText(props) ?? { width: 0, ascent: 0, descent: 0 }
function imageFiltersFor(
  blur: number | undefined,
  shadow: CanvasShadow | readonly CanvasShadow[] | undefined,
  shadowColor: string | undefined,
): ReactNode {
  const shadows = normalizedShadows(shadow, shadowColor)
  const hasBlur = blur !== undefined && blur > 0
  if (shadows.length === 0 && !hasBlur) return null
  const seen = new Map<string, number>()
  return (
    <>
      {shadows.map((layer) => {
        const signature = `${layer.offsetX}:${layer.offsetY}:${layer.blur}:${layer.color}`
        const count = seen.get(signature) ?? 0
        seen.set(signature, count + 1)
        return (
          // CSS `drop-shadow` / Canvas 2D `shadowBlur` defines blur radius as
          // ~2x Gaussian sigma, while Skia's `Shadow` expects sigma directly.
          <SkiaShadow
            key={`shadow:${signature}:${count}`}
            dx={layer.offsetX}
            dy={layer.offsetY}
            blur={layer.blur / 2}
            color={layer.color}
          />
        )
      })}
      {hasBlur ? <SkiaBlur blur={blur} mode="clamp" /> : null}
    </>
  )
}

function paintLayers<Geometry extends object>(
  key: string,
  Shape: ComponentType<Geometry & DrawingNodeProps>,
  geometry: Geometry,
  paint: CanvasPaintProps,
) {
  const layers: ReactNode[] = []
  const hasFill = paintFills(paint)
  const hasStroke = paintStrokes(paint)
  const blendMode = skiaBlendMode(paint.blendMode)
  const filters = imageFiltersFor(paint.blur, paint.shadow, paint.shadowColor)
  if (hasFill) {
    layers.push(
      <Shape
        key={`${key}:fill`}
        {...geometry}
        color={colorFor(paint.fill, 'black')}
        opacity={paint.opacity}
        blendMode={blendMode}
        style="fill"
      >
        {gradientShader(paint.fill as CanvasPaint)}
        {filters}
      </Shape>,
    )
  }
  if (hasStroke) {
    const dash =
      paint.strokeDash && paint.strokeDash.length >= 2 ? (
        <SkiaDashPathEffect intervals={[...paint.strokeDash]} />
      ) : null
    layers.push(
      <Shape
        key={`${key}:stroke`}
        {...geometry}
        color={colorFor(paint.stroke)}
        opacity={paint.opacity}
        blendMode={blendMode}
        style="stroke"
        strokeWidth={paint.strokeWidth ?? 1}
        strokeCap={paint.lineCap}
        strokeJoin={paint.lineJoin}
      >
        {gradientShader(paint.stroke as CanvasPaint)}
        {dash}
        {filters}
      </Shape>,
    )
  }
  return layers
}

function renderNode(node: CanvasSceneNode, key: string): ReactNode {
  switch (node.kind) {
    case 'group': {
      const filters = imageFiltersFor(node.props.blur, node.props.shadow, node.props.shadowColor)
      const needsLayer = node.props.blendMode !== undefined || filters !== null
      return (
        <SkiaGroup
          key={key}
          opacity={node.props.opacity}
          blendMode={skiaBlendMode(node.props.blendMode)}
          layer={needsLayer ? true : undefined}
          transform={transformFor(node.props.transform)}
          origin={
            node.props.transform
              ? { x: node.props.transform.originX ?? 0, y: node.props.transform.originY ?? 0 }
              : undefined
          }
        >
          {filters}
          {node.children.map((child, index) => renderNode(child, `${key}.${index}`))}
        </SkiaGroup>
      )
    }
    case 'clip': {
      const props = node.props as Omit<ClipProps, 'children'>
      const clip =
        props.path !== undefined
          ? props.path
          : // `?? 0` on all four, as `pointInClip` and the Canvas2D renderer
            // already do. The union says a rectangle clip has a width, but
            // the scene node is reached through a cast, so nothing enforces
            // it -- and Skia given `undefined` clips to nothing in silence.
            {
              x: props.x ?? 0,
              y: props.y ?? 0,
              width: props.width ?? 0,
              height: props.height ?? 0,
            }
      return (
        <SkiaGroup key={key} clip={clip}>
          {node.children.map((child, index) => renderNode(child, `${key}.${index}`))}
        </SkiaGroup>
      )
    }
    case 'rect':
      return paintLayers(
        key,
        SkiaRect,
        {
          x: node.props.x ?? 0,
          y: node.props.y ?? 0,
          width: node.props.width,
          height: node.props.height,
        },
        node.props,
      )
    case 'rounded-rect':
      return paintLayers(
        key,
        SkiaRoundedRect,
        {
          x: node.props.x ?? 0,
          y: node.props.y ?? 0,
          width: node.props.width,
          height: node.props.height,
          r: node.props.radius,
        },
        node.props,
      )
    case 'circle':
      return paintLayers(
        key,
        SkiaCircle,
        {
          cx: node.props.cx,
          cy: node.props.cy,
          r: node.props.radius,
        },
        node.props,
      )
    case 'ellipse':
      return paintLayers(
        key,
        SkiaOval,
        {
          rect: {
            x: node.props.cx - node.props.radiusX,
            y: node.props.cy - node.props.radiusY,
            width: node.props.radiusX * 2,
            height: node.props.radiusY * 2,
          },
        },
        node.props,
      )
    case 'line':
      return paintLayers(
        key,
        SkiaLine,
        {
          p1: { x: node.props.x1, y: node.props.y1 },
          p2: { x: node.props.x2, y: node.props.y2 },
        },
        { ...node.props, fill: 'none', stroke: node.props.stroke ?? 'black' },
      )
    case 'text': {
      const font = fontFor(node.props)
      // One Skia element per line. Skia draws a run rather than a
      // paragraph, so the breaking is the shared rule the Web renderer
      // follows and the widths are this font's -- the one about to draw
      // them.
      const lines = textLines(node.props, (run) => font.measureText(run).width)
      const hasDecoration =
        node.props.textDecorationLine !== undefined && node.props.textDecorationLine !== 'none'
      return lines.flatMap((line, index) => {
        const layers = paintLayers(
          `${key}:${index}`,
          SkiaText,
          {
            font,
            text: line.text,
            x: alignedX({ ...node.props, text: line.text }, font),
            y: line.y,
          },
          node.props,
        )
        if (!hasDecoration) return layers
        const segment = textDecorationSegment(node.props, line.y, font.measureText(line.text).width)
        if (!segment) return layers
        return [
          ...layers,
          ...paintLayers(
            `${key}:${index}:decoration`,
            SkiaLine,
            {
              p1: { x: segment.x1, y: segment.y },
              p2: { x: segment.x2, y: segment.y },
            },
            {
              fill: 'none',
              stroke: segment.color,
              strokeWidth: segment.thickness,
              strokeDash: segment.dash,
              opacity: node.props.opacity,
              blendMode: node.props.blendMode,
              blur: node.props.blur,
              shadow: node.props.shadow,
              shadowColor: node.props.shadowColor,
            },
          ),
        ]
      })
    }
    case 'path':
      return paintLayers(
        key,
        SkiaPath,
        {
          path: node.props.path,
          // `as const` so this stays the enum Skia names rather than
          // widening to `string`. The mapping itself was already right;
          // nothing was checking it.
          fillType: node.props.fillRule === 'evenodd' ? ('evenOdd' as const) : ('winding' as const),
        },
        node.props,
      )
    case 'triangle-mesh': {
      return <NativeTriangleMesh key={key} node={node} />
    }
    default:
      return unhandledShape(node, 'the Skia renderer')
  }
}

function viewportTransform(
  viewBox: CanvasProps['viewBox'],
  width: number,
  height: number,
  fit: CanvasProps['fit'],
): Transforms3d | undefined {
  if (!viewBox || width <= 0 || height <= 0 || viewBox[2] <= 0 || viewBox[3] <= 0) return undefined
  const scaleX = width / viewBox[2]
  const scaleY = height / viewBox[3]
  if ((fit ?? 'contain') === 'stretch') {
    const result: Transforms3d = []
    result.push({ scaleX })
    result.push({ scaleY })
    result.push({ translateX: -viewBox[0] })
    result.push({ translateY: -viewBox[1] })
    return result
  }
  const scale = Math.min(scaleX, scaleY)
  const result: Transforms3d = []
  result.push({ translateX: (width - viewBox[2] * scale) / 2 })
  result.push({ translateY: (height - viewBox[3] * scale) / 2 })
  result.push({ scale })
  result.push({ translateX: -viewBox[0] })
  result.push({ translateY: -viewBox[1] })
  return result
}

function Scene({ scene, transform }: { scene: CanvasScene; transform?: Transforms3d }) {
  const nodes = scene.map((node, index) => renderNode(node, `root.${index}`))
  return transform ? <SkiaGroup transform={transform}>{nodes}</SkiaGroup> : nodes
}

/**
 * How long a scene stays unchanged before it is drawn once more.
 *
 * Longer than a frame, so that an animation pays for one more drawing when it
 * stops and not for one per frame.
 */
const SETTLED_REDRAW_MS = 100
const EMPTY_SCENE: CanvasScene = []

/**
 * Skia's canvas, holding a scene it cannot be left showing an old version of.
 *
 * `@shopify/react-native-skia` 2.x loses a request to redraw that arrives
 * while it draws: it clears the request after drawing, not before, so a scene
 * handed over meanwhile is never shown (`RNSkView::requestRedraw`). The first
 * drawing, as Android hands over the surface, is the slowest, and a canvas
 * mounted empty was then left blank (#3032). Skia 3 takes the request first,
 * under another package name, `react-native-skia`.
 *
 * So the caller mounts this once there is something to draw, and a scene that
 * has settled is drawn again. That request cannot be lost the same way on
 * Android: the timer runs from the frame callback of the thread that draws, so
 * a drawing under way when the scene arrived has ended by then.
 */
function SkiaScene({ scene, transform }: { scene: CanvasScene; transform?: Transforms3d }) {
  const canvas = useRef<CanvasRef>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: what is drawn, and so when to draw it again.
  useEffect(() => {
    const timer = setTimeout(() => canvas.current?.redraw(), SETTLED_REDRAW_MS)
    return () => clearTimeout(timer)
  }, [scene, transform])
  // One element per scene. Skia records and draws whenever its children are a
  // new element, and a change here renders twice: once with the scene still to
  // be collected, then with the new one, which landed in the first's drawing.
  const drawing = useMemo(() => <Scene scene={scene} transform={transform} />, [scene, transform])
  return (
    <SkiaCanvas ref={canvas} style={StyleSheet.absoluteFill}>
      {drawing}
    </SkiaCanvas>
  )
}

function Root({
  children,
  className,
  style,
  width,
  height,
  viewBox,
  fit = 'contain',
  decorative,
  accessibilityLabel,
  accessibleFallback,
  onSizeChange,
  testID,
}: CanvasProps) {
  const pressedTarget = useRef<{ id: string; touchId: number } | undefined>(undefined)
  const navigation = useHozoNavigation()
  const { scene, collector, isInteractive, press, activate, interactions, interactionRevision } =
    useCanvasScene(children)
  const [layout, setLayout] = useState({
    width: width ?? viewBox?.[2] ?? 0,
    height: height ?? viewBox?.[3] ?? 0,
  })
  const sizeCallback = useRef(onSizeChange)
  sizeCallback.current = onSizeChange
  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout
    setLayout((current) =>
      current.width === next.width && current.height === next.height
        ? current
        : { width: next.width, height: next.height },
    )
  }
  useEffect(() => {
    if (layout.width <= 0 || layout.height <= 0) return
    sizeCallback.current?.({ ...layout, pixelRatio: PixelRatio.get() })
  }, [layout])
  const transform = useMemo(
    () => viewportTransform(viewBox, layout.width, layout.height, fit),
    [viewBox, layout, fit],
  )
  const hasValidViewport =
    !viewBox || (layout.width > 0 && layout.height > 0 && viewBox[2] > 0 && viewBox[3] > 0)
  // Kept once mounted: a scene emptied for a moment must not cost a new surface.
  const hasDrawn = useRef(false)
  if (hasValidViewport && scene.length > 0) hasDrawn.current = true
  const nativeClass = { className } as Record<string, unknown>
  const accessibilityMode = canvasAccessibilityMode({ decorative, accessibleFallback })
  const fallbackContent =
    typeof accessibleFallback === 'string' ||
    typeof accessibleFallback === 'number' ||
    typeof accessibleFallback === 'bigint' ? (
      <Text>{String(accessibleFallback)}</Text>
    ) : (
      accessibleFallback
    )
  const surfacePoint = (event: GestureResponderEvent): CanvasPoint => ({
    x: event.nativeEvent.locationX,
    y: event.nativeEvent.locationY,
  })
  const hitAt = (point: CanvasPoint) =>
    hitTestCanvas(
      scene,
      point,
      { width: layout.width, height: layout.height, viewBox, fit },
      isInteractive,
      { pathContains: pathHitTest, measureText },
    )
  const onStartShouldSetResponder = (event: GestureResponderEvent) => {
    pressedTarget.current = undefined
    if (event.nativeEvent.touches.length !== 1) return false
    const hit = hitAt(surfacePoint(event))
    if (hit) {
      pressedTarget.current = { id: hit.id, touchId: event.nativeEvent.identifier }
      activate(hit.id, canvasPressEvent(hit.point, surfacePoint(event)))
    }
    return hit !== undefined
  }
  const onResponderRelease = (event: GestureResponderEvent) => {
    const startedTarget = pressedTarget.current
    pressedTarget.current = undefined
    if (
      !startedTarget ||
      event.nativeEvent.touches.length > 0 ||
      event.nativeEvent.identifier !== startedTarget.touchId
    )
      return
    const point = surfacePoint(event)
    const hit = hitAt(point)
    activate(undefined, undefined)
    if (!hit || hit.id !== startedTarget.id) return
    const destination = press(hit.id, canvasPressEvent(hit.point, point))
    if (destination) {
      void activateHozoNavigation(navigation, destination, Linking.openURL)
    }
  }
  const onResponderTerminate = () => {
    pressedTarget.current = undefined
    activate(undefined, undefined)
  }

  /**
   * The same hover as the Web surface, from the same event.
   *
   * React Native's `View` declares the whole W3C pointer set and its
   * payload carries `pointerType` and `offsetX`/`offsetY`, so this is the
   * browser's handler with a different import. A tablet with a trackpad
   * and a phone with a mouse both reach it; a finger does not, and is
   * excluded by `pointerType` for the reason the Web side gives.
   *
   * Not verified on a device. The types and the prop declarations are as
   * far as this repository can check from here, and #26 asks for device
   * validation as an item of its own.
   */
  const pointerPoint = (event: PointerEvent): CanvasPoint => ({
    x: event.nativeEvent.offsetX,
    y: event.nativeEvent.offsetY,
  })
  const onPointerMove = (event: PointerEvent) => {
    if (event.nativeEvent.pointerType === 'touch') return
    const point = pointerPoint(event)
    const hit = hitAt(point)
    activate(hit?.id, hit ? canvasPressEvent(hit.point, point) : undefined)
  }
  const onPointerLeave = () => activate(undefined, undefined)

  // Memoised on the scene, which is the only thing that can change the
  // answer. Without this it walked every node on every render of the
  // surface -- a second full traversal beside the snapshot and the
  // redraw, for a list that changes only when a shape is added, removed
  // or renamed.
  //
  // `interactions` is a stable store rather than a value, so it is not a
  // dependency: a handler arriving or leaving mutates it without a new
  // scene. That is why the list is rebuilt whenever the scene is, which
  // is also when a shape's presence could have changed.
  // Only in `label` mode, and that is the whole condition. A
  // `decorative` surface has said it carries no information and a
  // surface with an `accessibleFallback` has supplied it; second-guessing
  // either would be arguing with an author who already answered. What is
  // left is the one where a single name stands for a drawing, and the
  // drawing has words the name does not.
  if (accessibilityMode === 'label') {
    reportUnreadableText(canvasUnreadableText(scene, accessibilityLabel), (message) =>
      console.warn(`[hozo] ${message}`),
    )
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: the registry revision intentionally invalidates semantic controls without redrawing the scene
  const controls = useMemo(
    () => canvasControls(scene, interactions, (message) => console.warn(`[hozo] ${message}`)),
    [scene, interactions, interactionRevision],
  )
  const hasControls = controls.length > 0
  const pointFor = (id: string) =>
    canvasNodePoint(scene, id, {
      width: layout.width,
      height: layout.height,
      viewBox,
      fit,
    }) ?? { point: { x: 0, y: 0 }, surfacePoint: { x: 0, y: 0 } }
  const accessibilityControlStyle = (id: string): ViewStyle => {
    const { surfacePoint } = pointFor(id)
    return {
      left: surfacePoint.x - 22,
      top: surfacePoint.y - 22,
    }
  }
  const activateControl = (id: string) => {
    const point = pointFor(id)
    const destination = press(id, canvasPressEvent(point.point, point.surfacePoint))
    if (destination) {
      void activateHozoNavigation(navigation, destination, Linking.openURL)
    }
  }

  return (
    <View
      {...nativeClass}
      style={[
        styles.root,
        width === undefined ? null : { width },
        height === undefined ? null : { height },
        style,
      ]}
      onLayout={onLayout}
      accessible={accessibilityMode === 'label' && !hasControls}
      accessibilityRole={accessibilityMode === 'label' && !hasControls ? 'image' : undefined}
      accessibilityLabel={
        accessibilityMode === 'label' && !hasControls ? accessibilityLabel : undefined
      }
      testID={testID}
      onStartShouldSetResponder={onStartShouldSetResponder}
      onResponderRelease={onResponderRelease}
      onResponderTerminate={onResponderTerminate}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {collector}
      <View
        style={StyleSheet.absoluteFill}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
      >
        {hasDrawn.current ? (
          <SkiaScene scene={hasValidViewport ? scene : EMPTY_SCENE} transform={transform} />
        ) : null}
      </View>
      {/*
        The same real controls the Web surface renders, in the shape this
        platform reads: an accessibility element per named interactive
        shape, with the destination/action role and the shape's name.

        The controls have real, minimum-sized native bounds centred on their
        shapes. Android omits clipped, empty descendants from its semantic
        tree. The layer ignores pointer input so these larger accessibility
        targets cannot change the Canvas hit-test contract; a screen-reader
        activation reaches the standard native `activate` action instead.
      */}
      {hasControls ? (
        <View style={styles.accessibilityLayer} pointerEvents="box-none">
          {/*
            An accessible parent groups its descendants into one native
            accessibility element. Keep a labelled interactive Canvas as a
            non-accessible container, then expose its image description and
            controls as siblings so TalkBack and VoiceOver can reach both.
          */}
          {accessibilityMode === 'label' ? (
            <View
              style={styles.accessibilityDescription}
              accessible
              accessibilityRole="image"
              accessibilityLabel={accessibilityLabel}
            />
          ) : null}
          {controls.map((control) => (
            <Pressable
              key={control.id}
              style={[styles.accessibilityControl, accessibilityControlStyle(control.id)]}
              pointerEvents="box-none"
              accessible
              accessibilityRole={control.destination ? 'link' : 'button'}
              accessibilityLabel={control.label}
              onPress={() => activateControl(control.id)}
              onAccessibilityEscape={() => activate(undefined, undefined)}
            />
          ))}
        </View>
      ) : null}
      {accessibilityMode === 'fallback' ? (
        <View style={styles.accessibleFallback} accessible={false} pointerEvents="none">
          {accessibilityLabel ? <Text>{accessibilityLabel}</Text> : null}
          {fallbackContent}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { position: 'relative', overflow: 'hidden' },
  accessibilityLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  accessibilityDescription: {
    position: 'absolute',
    width: 1,
    height: 1,
  },
  accessibilityControl: {
    position: 'absolute',
    width: 44,
    height: 44,
  },
  accessibleFallback: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
  },
})

/** Canvas root plus the same scene vocabulary exported on Web. */
export const Canvas = Object.assign(Root, {
  Group,
  Clip,
  // Under a local alias only because React Native's own `Text` is in
  // scope in this module; the public name is the same on both surfaces.
  Text: CanvasText,
  Rect,
  RoundedRect,
  Circle,
  Ellipse,
  Line,
  Path,
  TriangleMesh,
})
