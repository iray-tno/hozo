// Drawing helpers that more than one chart kind, or the shared renderer,
// uses. They live apart from the layouts they came from so that the
// renderer, the summary and a layout that borrows one do not load another
// kind's layout with it: Metro does not tree-shake, and a chart that is
// not drawn should not be in the bundle (#2482).

import type { Mark } from './model.ts'

export const TAU = Math.PI * 2

const round = (value: number) => Math.round(value * 100) / 100

/** A point on a circle, with 0 at twelve o'clock and angles clockwise. */
export function at(cx: number, cy: number, r: number, angle: number): [number, number] {
  return [round(cx + r * Math.sin(angle)), round(cy - r * Math.cos(angle))]
}

/**
 * One slice from `a0` to `a1`, as a path. A whole circle is two half arcs,
 * since an SVG arc whose ends meet draws nothing. With an inner radius the
 * slice is a ring segment: out along the outer arc, back along the inner.
 */
export function arcPath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  a0: number,
  a1: number,
): string {
  if (a1 - a0 >= TAU - 1e-9) {
    const half = a0 + Math.PI
    const ring = (r: number, sweep: 0 | 1) => {
      const [x0, y0] = at(cx, cy, r, a0)
      const [x1, y1] = at(cx, cy, r, half)
      return `M${x0},${y0}A${r},${r} 0 1 ${sweep} ${x1},${y1}A${r},${r} 0 1 ${sweep} ${x0},${y0}Z`
    }
    return inner > 0 ? ring(outer, 1) + ring(inner, 0) : ring(outer, 1)
  }
  const large = a1 - a0 > Math.PI ? 1 : 0
  const [ox0, oy0] = at(cx, cy, outer, a0)
  const [ox1, oy1] = at(cx, cy, outer, a1)
  const outerArc = `M${ox0},${oy0}A${outer},${outer} 0 ${large} 1 ${ox1},${oy1}`
  if (inner <= 0) return `${outerArc}L${round(cx)},${round(cy)}Z`
  const [ix0, iy0] = at(cx, cy, inner, a0)
  const [ix1, iy1] = at(cx, cy, inner, a1)
  return `${outerArc}L${ix1},${iy1}A${inner},${inner} 0 ${large} 0 ${ix0},${iy0}Z`
}

/** A bar bent along a ring, from `start` to `end`, as an SVG path. */
export function sweepPath(mark: Extract<Mark, { kind: 'sweep' }>): string {
  return arcPath(mark.cx, mark.cy, mark.outer, mark.inner, mark.start, mark.end)
}

/**
 * A flow's fill: translucent, so where flows cross both stay in sight and
 * the nodes read as the solid ends of them.
 */
export const FLOW_OPACITY = 0.4

type Flow = Extract<Mark, { kind: 'flow' }>

/**
 * A flow as a filled band: its top and bottom edges each a cubic curve,
 * level where it leaves and where it enters, bending half way across.
 */
export function flowPath(flow: Flow): string {
  const { x0, x1, y0, y1, width } = flow
  const mid = round((x0 + x1) / 2)
  const half = width / 2
  const a = round(y0 - half)
  const b = round(y1 - half)
  const c = round(y1 + half)
  const d = round(y0 + half)
  return (
    `M${x0},${a}C${mid},${a} ${mid},${b} ${x1},${b}` +
    `L${x1},${c}C${mid},${c} ${mid},${d} ${x0},${d}Z`
  )
}

type Candle = Extract<Mark, { kind: 'candle' }>

/** A candle's outline, and its wick. */
export const CANDLE_STROKE = 1.5

/** Whether the close is at or above the open; y runs down. */
export const isRising = (candle: Candle) => candle.close <= candle.open

/**
 * A candle as one path, stroked, and filled when it fell: the body, then
 * the wick in two parts, above and below it, so a hollow body stays hollow.
 * An open and close at one price leave a body with no height, a line across.
 */
export function candlePath(candle: Candle): string {
  const inset = Math.min(CANDLE_STROKE, candle.width) / 2
  const left = round(candle.x + inset)
  const width = round(candle.width - inset * 2)
  const middle = round(candle.x + candle.width / 2)
  const top = round(Math.min(candle.open, candle.close))
  const bottom = round(Math.max(candle.open, candle.close))
  return (
    `M${left},${top}h${width}v${round(bottom - top)}h${-width}Z` +
    `M${middle},${round(candle.high)}V${top}M${middle},${bottom}V${round(candle.low)}`
  )
}

/** Black or white text on `color`, whichever has more contrast; white for a colour it cannot read. */
export function labelInk(color: string): '#000000' | '#ffffff' {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1]
  if (!hex) return '#ffffff'
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = Number.parseInt(full.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  // Either of black and white has at least 4.58:1 against any colour.
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff'
}

/** A fraction as a percentage, to one decimal where it needs one: "40%", "12.5%". */
export function percent(fraction: number): string {
  return `${Number((fraction * 100).toFixed(1))}%`
}

/** A funnel's second series' label, read in the table and with each stage. */
export const KEPT_LABEL = 'Kept from the stage before'
