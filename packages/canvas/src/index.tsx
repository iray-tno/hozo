import { activateHozoNavigation, useHozoNavigation } from '@hozo/engine/navigation'
import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { type CanvasAccessibilityProps, canvasAccessibilityMode } from './accessibility.ts'
import { canvasFocusRing, drawCanvasFocusRing } from './focus-ring.ts'
import {
  type CanvasPoint,
  type CanvasTextMetrics,
  canvasNodePoint,
  hitTestCanvas,
} from './hit-test.ts'
import { renderCanvas2D } from './render-canvas-2d.ts'
import {
  BoundedCache,
  type CanvasScene,
  Circle,
  Clip,
  canvasControls,
  canvasMeshTextureColor,
  canvasPressEvent,
  canvasTextureUri,
  canvasUnreadableText,
  cssFontShorthand,
  Ellipse,
  Group,
  Line,
  Path,
  Rect,
  RoundedRect,
  reportUnreadableText,
  Text,
  type TextProps,
  TriangleMesh,
  transformCanvasText,
  useCanvasScene,
} from './scene.tsx'
import { wrapText } from './wrap-text.ts'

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
export { type CanvasViewport, renderCanvas2D } from './render-canvas-2d.ts'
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
// The rule on its own, for a caller with a measurement of its own --
// one that already knows its metrics, or is laying out for a font it
// will load later.
export { textLines, wrapText } from './wrap-text.ts'

/**
 * A run of text, measured the way the renderer measures it.
 *
 * `actualBoundingBox*` rather than `fontBoundingBox*`: the ink, not the
 * line box. A label sits where its glyphs are, and the font box of a
 * run with no descenders reaches below anything on screen.
 */
function measureWith(context: CanvasRenderingContext2D, props: TextProps): CanvasTextMetrics {
  context.save()
  context.font = cssFontShorthand(props)
  const metrics = context.measureText(transformCanvasText(props.text, props.textTransform))
  context.restore()
  return {
    width: metrics.width,
    ascent: metrics.actualBoundingBoxAscent ?? 0,
    descent: metrics.actualBoundingBoxDescent ?? 0,
  }
}

/**
 * A context to measure with for a caller that is not inside a surface.
 *
 * Text metrics read nothing from a canvas but its `font`, so a caller
 * laying out before anything has mounted gets the numbers the drawing
 * context would have given. Made once and kept: an element per
 * measurement would be the expensive part of this.
 */
let measuringContext: CanvasRenderingContext2D | null | undefined
function sharedContext() {
  if (measuringContext === undefined) {
    measuringContext = globalThis.document?.createElement('canvas').getContext('2d') ?? null
  }
  return measuringContext
}

/**
 * What a label will occupy, for a caller placing something against it.
 *
 * The measurement this package took internally and kept. Sizing a
 * tooltip against a label, or deciding where a line has to break, meant
 * guessing at metrics only Hozo could see.
 *
 * `undefined` where there is no renderer to ask -- a server, a test --
 * which is the refusal a path hit test makes there for the same reason.
 * A guess would be a layout that moves on hydration.
 */
export function measureCanvasText(props: TextProps): CanvasTextMetrics | undefined {
  const context = sharedContext()
  return context ? measureWith(context, props) : undefined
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
  const context = sharedContext()
  if (!context) return undefined
  return wrapText(
    transformCanvasText(props.text, props.textTransform),
    maxWidth,
    (run) => measureWith(context, { ...props, text: run, textTransform: 'none' }).width,
  )
}

export type CanvasProps = CanvasAccessibilityProps & {
  children?: ReactNode
  className?: string
  onSizeChange?: (size: CanvasSize) => void
  /**
   * Reports whether the Web `<canvas>` is intersecting the viewport while the
   * document is visible. No observer is attached when omitted; unused on React Native.
   */
  onVisibilityChange?: (visible: boolean) => void
  style?: CSSProperties
  width?: number
  height?: number
  viewBox?: readonly [x: number, y: number, width: number, height: number]
  fit?: 'contain' | 'stretch'
  /**
   * Draw a ring around the shape the keyboard has reached. Turn it off only
   * to draw one of your own, from `onActiveChange`. Web only: on React Native
   * each shape's control lies over it, and the platform marks that.
   * @default true
   */
  focusRing?: boolean
  testID?: string
}

export interface CanvasSize {
  width: number
  height: number
  pixelRatio: number
}

const useIsoLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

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
  onVisibilityChange,
  focusRing = true,
  testID,
}: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pressedTargets = useRef(new Map<number, string>())
  const navigation = useHozoNavigation()
  const { scene, collector, isInteractive, press, activate, interactions, interactionRevision } =
    useCanvasScene(children)
  const [size, setSize] = useState<CanvasSize>(() => ({
    width: width ?? viewBox?.[2] ?? 300,
    height: height ?? viewBox?.[3] ?? 150,
    pixelRatio: 1,
  }))
  const sizeCallback = useRef(onSizeChange)
  sizeCallback.current = onSizeChange
  const visibilityCallback = useRef(onVisibilityChange)
  visibilityCallback.current = onVisibilityChange
  const observeVisibility = Boolean(onVisibilityChange)
  const textureImages = useRef(new Map<string, HTMLImageElement>())
  const textureMounted = useRef(false)
  const [textureRevision, setTextureRevision] = useState(0)
  const [focused, setFocused] = useState<string>()

  useEffect(() => {
    textureMounted.current = true
    return () => {
      textureMounted.current = false
    }
  }, [])

  useEffect(() => {
    if (typeof Image === 'undefined') return
    const visit = (nodes: CanvasScene) => {
      for (const node of nodes) {
        if (node.kind === 'triangle-mesh' && node.props.texture) {
          const uri = canvasTextureUri(node.props.texture.source)
          if (!uri) continue
          const color = canvasMeshTextureColor(node.props.texture)
          const readable = color && (color.r !== 1 || color.g !== 1 || color.b !== 1)
          const cached = textureImages.current.get(uri)
          if (cached && (!readable || cached.crossOrigin === 'anonymous')) continue
          const image = new Image()
          // Static RGB modulation reads pixels once. Request CORS only for
          // that path; ordinary images must still draw without CORS support.
          if (readable) image.crossOrigin = 'anonymous'
          textureImages.current.set(uri, image)
          image.onload = () => {
            if (textureImages.current.get(uri) !== image) return
            if (textureMounted.current) setTextureRevision((revision) => revision + 1)
          }
          image.onerror = () => {
            if (textureImages.current.get(uri) !== image) return
            textureImages.current.delete(uri)
            if (readable)
              console.warn(
                '[hozo] Portable texture colour modulation could not load a readable image; external images need CORS support.',
              )
            if (textureMounted.current) setTextureRevision((revision) => revision + 1)
          }
          image.src = uri
        } else if (node.kind === 'group' || node.kind === 'clip') {
          visit(node.children)
        }
      }
    }
    visit(scene)
  }, [scene])

  const textureImage = useCallback((source: Parameters<typeof canvasTextureUri>[0]) => {
    const uri = canvasTextureUri(source)
    if (!uri) return undefined
    const image = textureImages.current.get(uri)
    return image?.complete && image.naturalWidth > 0 ? image : undefined
  }, [])

  useIsoLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const measure = () => {
      const bounds = canvas.getBoundingClientRect()
      const next = {
        width: width ?? (bounds.width || viewBox?.[2] || 300),
        height: height ?? (bounds.height || viewBox?.[3] || 150),
        pixelRatio: globalThis.devicePixelRatio || 1,
      }
      setSize((current) =>
        current.width === next.width &&
        current.height === next.height &&
        current.pixelRatio === next.pixelRatio
          ? current
          : next,
      )
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    observer?.observe(canvas)
    const browserWindow = globalThis.window
    if (typeof browserWindow?.addEventListener === 'function') {
      browserWindow.addEventListener('resize', measure)
    }
    return () => {
      observer?.disconnect()
      if (typeof browserWindow?.removeEventListener === 'function') {
        browserWindow.removeEventListener('resize', measure)
      }
    }
  }, [width, height, viewBox])

  useIsoLayoutEffect(() => {
    sizeCallback.current?.(size)
  }, [size])

  useEffect(() => {
    if (!observeVisibility) return
    const canvas = canvasRef.current
    if (!canvas) return
    if (typeof IntersectionObserver !== 'function' || typeof document === 'undefined') {
      visibilityCallback.current?.(true)
      return
    }
    let intersecting = false
    let reported: boolean | undefined
    const update = () => {
      const next = intersecting && !document.hidden
      if (reported === next) return
      reported = next
      visibilityCallback.current?.(next)
    }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      if (!entry) return
      intersecting = entry.isIntersecting
      update()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [observeVisibility])

  useIsoLayoutEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    renderCanvas2D(context, scene, { ...size, viewBox, fit }, textureImage)
    if (!focusRing || focused === undefined) return
    const ring = canvasFocusRing(scene, focused, { ...size, viewBox, fit }, (props) =>
      measureWith(context, props),
    )
    if (ring) drawCanvasFocusRing(context, ring, size.pixelRatio)
  }, [scene, size, viewBox, fit, textureImage, textureRevision, focusRing, focused])

  const rootStyle: CSSProperties = {
    width: width ?? style?.width ?? 300,
    height: height ?? style?.height ?? 150,
    ...style,
    ...(width === undefined ? null : { width }),
    ...(height === undefined ? null : { height }),
  }
  const accessibilityMode = canvasAccessibilityMode({ decorative, accessibleFallback })
  const surfacePoint = (event: ReactPointerEvent<HTMLCanvasElement>): CanvasPoint => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - bounds.left) * size.width) / (bounds.width || size.width || 1),
      y: ((event.clientY - bounds.top) * size.height) / (bounds.height || size.height || 1),
    }
  }
  /**
   * Containment answered by the same engine that draws the path.
   *
   * `Path2D` objects are cached by their string: constructing one parses
   * the path, and a pointer moving across a chart would otherwise reparse
   * every path on every frame.
   *
   * The context is the offscreen one this surface already draws with, and
   * `isPointInPath` reads no state from it beyond the path and the point.
   */
  const paths = useRef(new BoundedCache<Path2D>(256))
  const pathHitTest = (path: string, fillRule: 'nonzero' | 'evenodd', point: CanvasPoint) => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return false
    let path2d = paths.current.get(path)
    if (!path2d) {
      path2d = new Path2D(path)
      paths.current.set(path, path2d)
    }
    // Reset first. `isPointInPath` reads the point in the context's
    // *current* transform, and the point handed here is already in the
    // path's own coordinates -- the hit test inverted the viewport and
    // every ancestor to get it there. Relying on the render pass having
    // left an identity transform behind would work today and break the
    // first time something drew after it.
    context.save()
    context.setTransform(1, 0, 0, 1, 0, 0)
    const inside = context.isPointInPath(path2d, point.x, point.y, fillRule)
    context.restore()
    return inside
  }

  /**
   * A run measured by the context that will draw it.
   *
   * Falls back to the shared one before this surface has mounted, which
   * agrees with it: text metrics read nothing from a canvas but its
   * `font`.
   */
  const measureText = (props: TextProps): CanvasTextMetrics => {
    const context = canvasRef.current?.getContext('2d')
    if (context) return measureWith(context, props)
    return measureCanvasText(props) ?? { width: 0, ascent: 0, descent: 0 }
  }

  const hitAt = (point: CanvasPoint) =>
    hitTestCanvas(
      scene,
      point,
      { width: size.width, height: size.height, viewBox, fit },
      isInteractive,
      { pathContains: pathHitTest, measureText },
    )
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    pressedTargets.current.delete(event.pointerId)
    if (!event.isPrimary || (event.button !== 0 && event.button !== 1)) return
    const hit = hitAt(surfacePoint(event))
    if (!hit) return
    if (event.button === 1 && interactions.destination(hit.id)) event.preventDefault()
    pressedTargets.current.set(event.pointerId, hit.id)
    if (event.pointerType === 'touch') {
      activate(hit.id, canvasPressEvent(hit.point, surfacePoint(event)))
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const startedTarget = pressedTargets.current.get(event.pointerId)
    pressedTargets.current.delete(event.pointerId)
    if (!startedTarget) return
    const point = surfacePoint(event)
    const hit = hitAt(point)
    // The finger has gone, so it indicates nothing -- whether or not the
    // release also counted as a press.
    if (event.pointerType === 'touch') activate(undefined, undefined)
    if (!hit || hit.id !== startedTarget) return
    const pressEvent = canvasPressEvent(hit.point, point, event)
    const destination = press(hit.id, pressEvent)
    if (!destination) return

    const newContext = event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey
    if (newContext || destination.external) {
      window.open(destination.href, '_blank', 'noopener,noreferrer')
      return
    }
    void activateHozoNavigation(navigation, destination, (href) => window.location.assign(href))
  }
  const onPointerCancel = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    pressedTargets.current.delete(event.pointerId)
    activate(undefined, undefined)
  }
  /**
   * What a mouse or a pen indicates by being over it.
   *
   * `pointerType` decides whether this counts, and it has to: a finger
   * emits `pointermove` too, but only while it is touching, so treating
   * that as hover would make a tap indicate the shape it landed on and
   * keep indicating it after the finger left. Touch indicates by holding
   * instead, which is what the press handlers below do.
   */
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === 'touch') return
    const point = surfacePoint(event)
    const hit = hitAt(point)
    activate(hit?.id, hit ? canvasPressEvent(hit.point, point) : undefined)
  }
  const onPointerLeave = () => activate(undefined, undefined)

  // Warned always rather than in development only: this package has no
  // build-time channel to say it in, and a control nobody can reach is
  // not a development-only problem. `canvasControls` says it once per
  // shape.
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
  /**
   * Where a keyboard "is" when it reaches a shape.
   *
   * Its centre in scene coordinates, and the same in surface coordinates
   * only because there is nothing better: a keyboard has no cursor, and a
   * tooltip still has to be told somewhere to appear. A chart that wants
   * to place it from the datum rather than from the point already knows
   * which shape it is.
   */
  const pointFor = (id: string) =>
    canvasNodePoint(scene, id, { width: size.width, height: size.height, viewBox, fit }) ?? {
      point: { x: 0, y: 0 },
      surfacePoint: { x: 0, y: 0 },
    }

  const focusHandlers = (id: string, at: ReturnType<typeof pointFor>) => ({
    onFocus: () => {
      setFocused(id)
      activate(id, canvasPressEvent(at.point, at.surfacePoint))
    },
    onBlur: () => {
      setFocused(undefined)
      activate(undefined, undefined)
    },
  })

  return (
    <>
      <canvas
        ref={canvasRef}
        className={className}
        style={rootStyle}
        width={Math.max(1, Math.round(size.width * size.pixelRatio))}
        height={Math.max(1, Math.round(size.height * size.pixelRatio))}
        aria-hidden={accessibilityMode === 'label' ? undefined : true}
        aria-label={accessibilityMode === 'label' ? accessibilityLabel : undefined}
        role={accessibilityMode === 'label' ? 'img' : undefined}
        data-testid={testID}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onLostPointerCapture={onPointerCancel}
      >
        {collector}
      </canvas>
      {/*
        A real control per named interactive shape.

        The canvas is one element and the shapes in it are pixels, so a
        keyboard has nothing to reach and a screen reader has nothing to
        announce. Actions become buttons; destinations become anchors. Both
        have real focus, native keyboard behaviour, and accessible names,
        placed in the same visually-hidden layer the fallback already uses,
        in scene order so the tab order is the reading order.

        Focus moves the active target, which is what makes a tooltip
        appear for a keyboard the same way hovering does for a mouse. The
        surface point is the shape's own: a keyboard has no cursor, so
        there is no other honest answer.

        Rendered whenever there is a named control, not only in
        `fallback` mode. A pressable shape is a control however the
        surface chooses to describe itself.
      */}
      {controls.length > 0 ? (
        <div style={accessibleOnlyStyle} data-hozo-canvas-controls="">
          {controls.map((control) => {
            const point = pointFor(control.id)
            if (control.destination) {
              return (
                <a
                  key={control.id}
                  href={control.destination.href}
                  target={control.destination.external ? '_blank' : undefined}
                  rel={control.destination.external ? 'noreferrer noopener' : undefined}
                  data-hozo-navigation-replace={control.destination.replace ? '' : undefined}
                  onClick={(event) => {
                    const pressEvent = canvasPressEvent(point.point, point.surfacePoint, event)
                    press(control.id, pressEvent)
                    if (pressEvent.defaultPrevented) event.preventDefault()
                  }}
                  {...focusHandlers(control.id, point)}
                >
                  {control.label}
                </a>
              )
            }
            return (
              <button
                data-hozo-pressable=""
                key={control.id}
                type="button"
                onClick={() => press(control.id, canvasPressEvent(point.point, point.surfacePoint))}
                {...focusHandlers(control.id, point)}
              >
                {control.label}
              </button>
            )
          })}
        </div>
      ) : null}
      {accessibilityMode === 'fallback' ? (
        <div
          style={accessibleOnlyStyle}
          role={accessibilityLabel ? 'group' : undefined}
          aria-label={accessibilityLabel}
          data-hozo-canvas-fallback=""
        >
          {accessibleFallback}
        </div>
      ) : null}
    </>
  )
}

const accessibleOnlyStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
}

/** Canvas root plus its platform-neutral scene vocabulary. */
export const Canvas = Object.assign(Root, {
  Group,
  Clip,
  Text,
  Rect,
  RoundedRect,
  Circle,
  Ellipse,
  Line,

  Path,
  TriangleMesh,
})
