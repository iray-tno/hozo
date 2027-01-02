import type { CanvasHitTestViewport, CanvasPoint } from '@hozo/canvas'

type Box = NonNullable<CanvasHitTestViewport['viewBox']>
type Size = Pick<CanvasHitTestViewport, 'width' | 'height'>
export type Motion = { from: CanvasPoint; to: CanvasPoint; factor: number }
export type Camera = { center: CanvasPoint; zoom: number }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high))

// Persist a scene point across layout changes. The fitted scene (including
// any letterbox margins) is the limit of travel at every magnification.
export function viewport(
  {
    width,
    height,
    viewBox: bounds,
    fit = 'contain',
  }: Size & { viewBox: Box; fit?: CanvasHitTestViewport['fit'] },
  camera?: Camera,
) {
  const [left, top, w, h] = bounds
  const middle = { x: width / 2, y: height / 2 }
  const home = { x: left + w / 2, y: top + h / 2 }
  const center = camera?.center ?? home
  const zoom = clamp(camera?.zoom ?? 1, 1, 8)
  const sx = width / w
  const sy = height / h
  const xScale = (fit === 'stretch' ? sx : Math.min(sx, sy)) * zoom
  const yScale = (fit === 'stretch' ? sy : Math.min(sx, sy)) * zoom
  if (
    ![width, height, w, h, xScale, yScale].every((n) => Number.isFinite(n) && n > 0) ||
    ![home.x, home.y, center.x, center.y, zoom, xScale * yScale].every(Number.isFinite) ||
    xScale * yScale < Number.EPSILON
  )
    return undefined

  const viewBox: Box = [center.x - w / (2 * zoom), center.y - h / (2 * zoom), w / zoom, h / zoom]
  const toScene = ({ x, y }: CanvasPoint) => ({
    x: center.x + (x - middle.x) / xScale,
    y: center.y + (y - middle.y) / yScale,
  })
  const toSurface = ({ x, y }: CanvasPoint) => ({
    x: middle.x + (x - center.x) * xScale,
    y: middle.y + (y - center.y) * yScale,
  })

  // A pinch can translate and scale in the same frame. Solve for the new
  // center using the actual (clamped) zoom before applying the pan bounds.
  function move({ from, to, factor }: Motion): Camera {
    if (![from.x, from.y, to.x, to.y, factor].every(Number.isFinite) || factor <= 0)
      return { center, zoom }
    const next = clamp(zoom * factor, 1, 8)
    const anchor = toScene(from)
    const dx = (w - w / next) / 2
    const dy = (h - h / next) / 2
    return {
      zoom: next,
      center: {
        x: clamp(anchor.x - ((to.x - middle.x) / xScale) * (zoom / next), home.x - dx, home.x + dx),
        y: clamp(anchor.y - ((to.y - middle.y) / yScale) * (zoom / next), home.y - dy, home.y + dy),
      },
    }
  }

  return { surface: { width, height, viewBox, fit }, zoom, middle, toScene, toSurface, move }
}

export function pinch(a: CanvasPoint, b: CanvasPoint) {
  return {
    point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  }
}
