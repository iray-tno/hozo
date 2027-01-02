// The chart model: data and a chart definition in, plot geometry and marks
// out (RFC 015 §4). Pure: no React, no platform, so the SVG renderer, a
// later Canvas renderer and the accessible table all read one answer.

import type { Candles } from './candlestick.ts'
import type { Funnel } from './funnel.ts'
import type { Grid } from './heatmap.ts'
import { lazyNames, type Names } from './names.ts'
import type { Radial } from './pie.ts'
import type { Radar } from './radar.ts'
import type { RadialBar } from './radial-bar.ts'
import type { Sankey } from './sankey.ts'
import {
  type BandScale,
  bandScale,
  linearScale,
  logScale,
  niceDomain,
  niceLogDomain,
  pointScale,
  type ValueScale,
} from './scale.ts'
import { type Placed, thinLine } from './thin.ts'
import { type TimeZone, timeDomain, timeFormatter, timeTicks, timeValue } from './time.ts'
import type { Tree } from './treemap.ts'

export interface ChartSeries {
  /** The field of each row that holds this series' value. */
  key: string
  /** What a reader hears and the legend shows. */
  label: string
  /**
   * This series' colour, any value the platform's SVG accepts. A runtime
   * string cannot be a class list on Native, where `className` is
   * compile-time input; the default palette applies when absent.
   */
  color?: string
  /**
   * How this series' values read, over the chart's `y.format`: a funnel's
   * counts and the percentage each stage kept are two series in one table.
   */
  format?: (value: number) => string
}

export interface ChartXAxis {
  /** The field of each row that holds its category. */
  key: string
  label?: string
  format?: (value: unknown) => string
  /**
   * `'time'`: each row's field is a `Date`, milliseconds or a date string,
   * read as a date. Line and Area then place rows by when they happened,
   * with ticks on calendar boundaries; rows go in time order.
   */
  type?: 'category' | 'time'
  /** A time axis' zone: UTC by default, so server and browser agree. */
  timeZone?: TimeZone
  /** The locale dates are written in; `'en-US'` by default. */
  locale?: string
}

export interface ChartYAxis {
  label?: string
  format?: (value: number) => string
  /** A fixed domain; otherwise the data's, widened to round ticks. */
  domain?: readonly [number, number]
  /**
   * `'log'`, base 10, for values across orders of magnitude; Line and
   * Scatter only, because a bar or an area measures from zero, which a log
   * axis does not have. Zero and below are left undrawn and still read.
   */
  scale?: 'linear' | 'log'
}

export interface Margin {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * A target, threshold or normal range on the value axis: a line at
 * `value`, or a band from `value` to `to`. It is part of what the chart
 * says, so the summary reads it after the series.
 */
export interface ChartReference {
  value: number
  to?: number
  label: string
}

/** A reference placed on the value axis: `start` and `end` are positions. */
export interface PlacedReference extends ChartReference {
  start: number
  end?: number
}

export interface ChartInput {
  data: readonly Record<string, unknown>[]
  x: ChartXAxis
  y?: ChartYAxis
  series: readonly ChartSeries[]
  width: number
  height: number
  /** Overrides the estimated space for the axes, side by side. */
  margin?: Partial<Margin>
  /** The tick label size the margins are estimated for. */
  fontSize?: number
  /** Lines and bands on the value axis; the domain widens to show them. */
  references?: readonly ChartReference[]
  /**
   * A key naming each series above the plot, so colour is never the only
   * way to tell them apart. Shown for two or more series unless false.
   */
  legend?: boolean
  /** How thick bars get and how far apart they stand; a theme sets it. */
  bar?: BarShape
}

export interface BarShape {
  /** The thickest a bar gets; 24 by default. */
  maxWidth?: number
  /** Between touching bars and between stacked segments; 2 by default. */
  gap?: number
}

/** One series in the key above the plot: a swatch at `x`, its label after it. */
export interface LegendKey {
  series: number
  label: string
  x: number
  /** The top of the key's row. */
  y: number
}

export interface BarChartInput extends ChartInput {
  stacked?: boolean
  /**
   * Bars run left to right, categories top to bottom: the layout for long
   * labels and rankings. `y` still describes the values, now along x.
   */
  horizontal?: boolean
}

/** A series of a composed chart, drawn as bars (the default) or as a line. */
export interface ComposedSeries extends ChartSeries {
  type?: 'bar' | 'line'
  /**
   * `'right'`: read against a second value axis on the right, with
   * `y2`'s domain and format, for a series in other units.
   */
  axis?: 'left' | 'right'
}

/**
 * How a line runs between values: straight, or a monotone curve that
 * bends through each value without overshooting it, so a curve never shows
 * a peak or a dip that is not in the data.
 */
export type Curve = 'linear' | 'monotone'

export interface LineChartInput extends ChartInput {
  curve?: Curve
  /**
   * Each series' name right of the plot, level with its last value, so a
   * line is named where it ends rather than by matching its colour to the key.
   */
  endLabels?: boolean
}

/** A series' name right of the plot, at `y`, its swatch starting at `x`. */
export interface EndLabel {
  series: number
  x: number
  y: number
  text: string
}

export interface ComposedChartInput extends ChartInput {
  series: readonly ComposedSeries[]
  /** How the line series run between values. */
  curve?: Curve
  /** The right value axis, for the series that name it. */
  y2?: ChartYAxis
  /**
   * Each line series' name right of the plot, past the right axis' labels,
   * level with its last value. Bars are not named: they end at every band.
   */
  endLabels?: boolean
}

export interface AreaChartInput extends LineChartInput {
  /** Each series' band sits on the ones before it, so the top edge is the total. */
  stacked?: boolean
}

export type Mark =
  | {
      kind: 'bar'
      series: number
      datum: number
      x: number
      y: number
      width: number
      height: number
      /**
       * The edge at the bar's value, rounded off; absent on a stacked
       * segment with another on top of it, whose ends both meet a neighbour.
       */
      end?: BarEnd
    }
  /** `dense` when the path is thinned: its numbers are not one to a value. */
  | { kind: 'line'; series: number; path: string; dense?: true }
  /**
   * The filled band under a line, or between two in a stack; translucent
   * when the bands of an unstacked chart overlap.
   */
  | { kind: 'area'; series: number; path: string; opacity: number; dense?: true }
  | { kind: 'point'; series: number; datum: number; cx: number; cy: number }
  /**
   * A pie or donut slice; `cx`/`cy` is the middle of its ring, and `tone`
   * its index into the palette, which is by slice rather than by row.
   */
  | {
      kind: 'arc'
      series: number
      datum: number
      tone: number
      path: string
      cx: number
      cy: number
    }
  /** A funnel stage: a trapezoid from its value's width to the next stage's. */
  | { kind: 'stage'; series: number; datum: number; path: string }
  /**
   * A radial bar: a ring segment from `start` to `end`, angles clockwise
   * from twelve o'clock, kept as numbers so a change of value can blend.
   */
  | {
      kind: 'sweep'
      series: number
      datum: number
      cx: number
      cy: number
      outer: number
      inner: number
      start: number
      end: number
    }
  /** A treemap leaf: its rectangle, and `tone` its top-level group's palette index. */
  | {
      kind: 'cell'
      series: number
      datum: number
      tone: number
      x: number
      y: number
      width: number
      height: number
    }
  /**
   * A heatmap cell: its rectangle, and `level` how strong its value is
   * drawn, 0 to 1 along the scale.
   */
  | {
      kind: 'tile'
      series: number
      datum: number
      level: number
      x: number
      y: number
      width: number
      height: number
    }
  /**
   * A Sankey flow: a band `width` thick from (`x0`, `y0`) to (`x1`, `y1`),
   * its middle at each end, kept as numbers so a change of value blends.
   */
  | {
      kind: 'flow'
      series: number
      datum: number
      x0: number
      x1: number
      y0: number
      y1: number
      width: number
    }
  /**
   * A candle: its body's left edge and width, and the y of each price, kept
   * apart so a change of value blends and its direction reads from them.
   */
  | {
      kind: 'candle'
      series: number
      datum: number
      x: number
      width: number
      open: number
      high: number
      low: number
      close: number
    }
  /** A Sankey node: not a datum, so `node` is its index among the nodes. */
  | {
      kind: 'node'
      series: number
      node: number
      x: number
      y: number
      width: number
      height: number
    }

export interface Tick {
  position: number
  label: string
  /**
   * The label is drawn against this edge of the chart rather than centred
   * on `position`, which would put part of it outside.
   */
  anchor?: 'start' | 'end'
}

export interface ChartModel {
  width: number
  height: number
  plot: { x: number; y: number; width: number; height: number }
  /** One label per row, in data order. */
  categories: string[]
  /**
   * The same labels, each written when it is read. Set where writing every
   * one is slow, as dates are; `categories` then writes them all.
   */
  names?: Names
  /** `values[series][datum]`; `undefined` is a gap, never zero. */
  values: (number | undefined)[][]
  marks: Mark[]
  xTicks: Tick[]
  yTicks: Tick[]
  /** The x centre of each datum, for pointer and touch to find the nearest. */
  centers: number[]
  /**
   * The datum at a point in the chart: nearest in x for Bar and Line, the
   * slice or legend row under it for a pie. -1 when there is none.
   */
  datumAt(x: number, y?: number): number
  /** A pie's geometry; absent on Bar and Line. */
  radial?: Radial
  /** A funnel's drop between stages and its labels; absent on other charts. */
  funnel?: Funnel
  /** A radial bar chart's rings, ticks and names; absent on other charts. */
  radialBar?: RadialBar
  /** A radar's centre, rings, spokes and their names; absent on other charts. */
  radar?: Radar
  /** A treemap's levels, rectangles and labels; absent on other charts. */
  tree?: Tree
  /** A heatmap's rows, columns and scale; absent on other charts. */
  grid?: Grid
  /** A Sankey's nodes, which flow joins which, and their names; absent on other charts. */
  sankey?: Sankey
  /** A candlestick chart's rows drawn and not, and its key; absent on other charts. */
  candles?: Candles
  /** The series key above the plot; absent or empty for one series and for a pie. */
  legend?: LegendKey[]
  /**
   * Horizontal bars: `centers` are then y positions, `xTicks` the values
   * and `yTicks` the categories.
   */
  horizontal?: boolean
  /**
   * A scatter plot's x values, read with each point: `values` formatted in
   * datum order, and how many rows had no x and were left out.
   * `inTable` is false when the x value is already the row's name.
   */
  xColumn?: { label: string; values: string[]; missing: number; inTable: boolean }
  /** Reference lines and bands, placed on the value axis (x when `horizontal`). */
  references: PlacedReference[]
  /** The value axis is logarithmic, which the summary says. */
  log?: boolean
  /**
   * The right value axis: its ticks, level with the left axis' so one set
   * of gridlines serves both, the series read against it, and how wide its
   * labels are, which a reference's label is placed beyond.
   */
  rightAxis?: { ticks: Tick[]; series: number[]; width: number }
  /**
   * Line and Area with `endLabels`: each series named right of the plot,
   * and how wide they are, which a reference's label is placed beyond.
   */
  endLabels?: { labels: EndLabel[]; width: number }
}

/** A row's value: finite, or a gap. A string or null is a gap, not zero. */
export function rowValue(row: Record<string, unknown>, key: string): number | undefined {
  const value = row[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export const defaultFormat = (value: number) => {
  // Ticks come from `ticks()`, which already avoids binary noise; this only
  // keeps a long fraction from widening the axis.
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(6)))
}

export function categoriesOf(input: ChartInput): string[] {
  const { format, key } = input.x
  if (format) return input.data.map((row) => format(row[key]))
  return dateNames(input)?.all() ?? input.data.map((row) => String(row[key] ?? ''))
}

/** The labels of a time axis without a `format` of its own, written as they are read. */
export function dateNames(input: ChartInput) {
  const { data, x } = input
  if (x.type !== 'time' || x.format) return undefined
  const times = data.map((row) => timeValue(row[x.key]))
  const date = timeFormatter(times, x.timeZone, x.locale)
  return lazyNames(times.length, (i) => {
    const ms = times[i]
    return ms === undefined ? String(data[i]?.[x.key] ?? '') : date(ms)
  })
}

/**
 * The width a label of `text` needs at `fontSize`, without measuring it.
 * Native cannot measure text synchronously, so phase 1 estimates (RFC 015
 * §4) from an average glyph of 0.6 em, wider for CJK; `margin` overrides
 * the result when the estimate is wrong.
 */
export function estimateTextWidth(text: string, fontSize: number): number {
  let ems = 0
  for (const char of text) ems += /[ᄀ-ￜ]/u.test(char) ? 1 : 0.6
  return ems * fontSize
}

/** `text`, or as much of it as `width` holds and an ellipsis. Only drawn names are shortened. */
export function fitText(text: string, width: number, fontSize: number): string {
  if (estimateTextWidth(text, fontSize) <= width) return text
  let out = ''
  for (const char of text) {
    if (estimateTextWidth(`${out}${char}…`, fontSize) > width) break
    out += char
  }
  return `${out.trimEnd()}…`
}

/**
 * Names in a row, centred `step` apart, and every how many of them to draw so
 * that none overlap. One longer than a third of the chart would leave out
 * nearly all the others (#2558), so each is then cut to its own step, or to a
 * quarter of the chart where a step holds only a few letters.
 */
export function rowOfNames(
  names: string[],
  step: number,
  fontSize: number,
  width: number,
  gap = fontSize,
) {
  const widest = (texts: string[]) =>
    Math.max(0, ...texts.map((text) => estimateTextWidth(text, fontSize)))
  let texts = names
  if (widest(names) > width / 3) {
    const room = names.length < 2 ? width : step >= fontSize * 5 ? step : width / 4
    texts = names.map((text) => fitText(text, room - gap, fontSize))
  }
  const every = step > 0 ? Math.max(1, Math.ceil((widest(texts) + gap) / step)) : 1
  return { texts, every }
}

export interface Frame {
  margin: Margin
  plot: ChartModel['plot']
  y: ValueScale
  yTicks: Tick[]
  /** The values `yTicks` are at, for an axis that lines up with them. */
  tickValues: number[]
  references: PlacedReference[]
  legend: LegendKey[]
}

/**
 * The series key, in rows across the top that wrap at the chart's width,
 * and the height it takes. One series needs no key: the chart's name says
 * what it plots.
 */
export function seriesLegend(input: ChartInput): { keys: LegendKey[]; height: number } {
  const fontSize = input.fontSize ?? 12
  if (input.legend === false || input.series.length < 2) return { keys: [], height: 0 }
  const gap = fontSize / 2
  const lineHeight = fontSize * 1.6
  const keys: LegendKey[] = []
  let x = gap
  let row = 0
  for (const [series, entry] of input.series.entries()) {
    const label = fitText(entry.label, input.width - fontSize - gap * 3, fontSize)
    const width = fontSize + gap + estimateTextWidth(label, fontSize)
    if (x > gap && x + width > input.width - gap) {
      x = gap
      row++
    }
    keys.push({ series, label, x, y: row * lineHeight })
    x += width + fontSize * 1.5
  }
  return { keys, height: (row + 1) * lineHeight + gap }
}

/**
 * The room a reference's label takes outside the plot: to the right of an
 * upright chart, so it never covers a bar or a line, or 0 with none.
 */
export function referenceRoom(
  references: readonly ChartReference[] | undefined,
  fontSize: number,
): number {
  if (!references?.length) return 0
  const widest = Math.max(...references.map((entry) => estimateTextWidth(entry.label, fontSize)))
  return Math.ceil(widest + fontSize)
}

/** The data's domain, widened so that every reference is inside it. */
function withReferences(
  domain: [number, number],
  references: readonly ChartReference[] = [],
): [number, number] {
  let [lo, hi] = domain
  for (const reference of references)
    for (const value of [reference.value, reference.to ?? reference.value])
      if (Number.isFinite(value)) {
        lo = Math.min(lo, value)
        hi = Math.max(hi, value)
      }
  return [lo, hi]
}

function placeReferences(
  references: readonly ChartReference[] = [],
  scale: ValueScale,
): PlacedReference[] {
  return references
    .filter((reference) => Number.isFinite(scale(reference.value)))
    .map((reference) => ({
      ...reference,
      start: scale(reference.value),
      ...(reference.to === undefined ? {} : { end: scale(reference.to) }),
    }))
}

/**
 * Margins and the y scale, which depend on each other through the tick
 * labels. `log` when the chart honours `y.scale`; `domain` is then the
 * positive values' extent.
 */
export function frame(input: ChartInput, domain: [number, number], log = false): Frame {
  const fontSize = input.fontSize ?? 12
  const format = input.y?.format ?? defaultFormat
  const gap = fontSize / 2
  const legend = seriesLegend(input)
  const top = input.margin?.top ?? gap + legend.height
  const bottom = input.margin?.bottom ?? fontSize + gap * 2 + (input.x.label ? fontSize + gap : 0)
  const plotHeight = Math.max(0, input.height - top - bottom)
  // A log axis has few ticks per decade, so it can afford one each a line apart.
  const count = Math.max(2, Math.floor(plotHeight / (log ? fontSize * 2 : 40)))
  const [lo, hi] = withReferences(domain, input.references)
  const [d0, d1] = input.y?.domain ?? (log ? niceLogDomain(lo, hi) : niceDomain(lo, hi, count))
  const y = (log ? logScale : linearScale)([d0, d1], [top + plotHeight, top])
  const tickValues = y.ticks(count)
  const labels = tickValues.map(format)
  const widest = Math.max(0, ...labels.map((label) => estimateTextWidth(label, fontSize)))
  const left =
    input.margin?.left ?? Math.ceil(widest + gap * 2 + (input.y?.label ? fontSize + gap : 0))
  const right = input.margin?.right ?? Math.max(gap * 2, referenceRoom(input.references, fontSize))
  const margin = { top, right, bottom, left }
  return {
    margin,
    plot: { x: left, y: top, width: Math.max(0, input.width - left - right), height: plotHeight },
    y,
    yTicks: tickValues.map((value, i) => ({ position: y(value), label: labels[i] as string })),
    tickValues,
    references: placeReferences(input.references, y),
    legend: legend.keys,
  }
}

/**
 * Every n-th category label, so that estimated labels do not overlap. A
 * first or last label centred on its tick would run past the chart's edge
 * where the margin is narrower than half of it, so it is pushed against the
 * edge instead; a neighbour it would then touch is left out.
 */
export function xTicks(
  categories: string[],
  centers: number[],
  step: number,
  fontSize: number,
  width: number,
): Tick[] {
  const { texts, every } = rowOfNames(categories, step, fontSize, width)
  const out: Tick[] = []
  for (let i = 0; i < texts.length; i += every)
    out.push({ position: centers[i] as number, label: texts[i] as string })
  return edgeLabels(out, fontSize, width)
}

/**
 * Ticks at any spacing, thinned to every n-th so that labels a step apart
 * do not overlap, then kept inside the chart.
 */
function spacedTicks(ticks: Tick[], fontSize: number, width: number): Tick[] {
  const widest = Math.max(0, ...ticks.map((tick) => estimateTextWidth(tick.label, fontSize)))
  let step = Number.POSITIVE_INFINITY
  for (let i = 1; i < ticks.length; i++)
    step = Math.min(step, Math.abs((ticks[i]?.position ?? 0) - (ticks[i - 1]?.position ?? 0)))
  const every = Number.isFinite(step) && step > 0 ? Math.ceil((widest + fontSize) / step) : 1
  return edgeLabels(
    ticks.filter((_, i) => i % every === 0),
    fontSize,
    width,
  )
}

/** The edge a tick's label is drawn against, inside the chart. */
export const EDGE_PAD = 2

/**
 * Pushes the outermost labels inside `[0, width]`, marking each moved one
 * with the edge it now ends at.
 */
export function edgeLabels(ticks: Tick[], fontSize: number, width: number): Tick[] {
  const half = (tick: Tick) => estimateTextWidth(tick.label, fontSize) / 2
  const clear = fontSize / 2
  const out = ticks.map((tick) => ({ ...tick }))
  const last = out.at(-1)
  if (last && last.position + half(last) > width - EDGE_PAD) {
    last.anchor = 'end'
    const before = out.at(-2)
    const start = width - EDGE_PAD - half(last) * 2
    if (before && before.position + half(before) + clear > start) out.splice(-2, 1)
  }
  const first = out[0]
  if (first && first !== out.at(-1) && first.position - half(first) < EDGE_PAD) {
    first.anchor = 'start'
    const after = out[1]
    const end = EDGE_PAD + half(first) * 2
    if (after && after !== out.at(-1) && after.position - half(after) - clear < end)
      out.splice(1, 1)
  }
  return out
}

export type BarEnd = 'top' | 'bottom' | 'left' | 'right'

/**
 * The thickest a bar gets. A band wider than its bars is left as air: a few
 * categories across a wide chart read as bars, not as slabs of colour.
 */
export const BAR_MAX = 24
/** Between touching bars, and between stacked segments, so each reads as one. */
const BAR_GAP = 2

/**
 * Where each of `groups` bars sits across a band starting at `start`: as
 * thick as fits up to `shape.maxWidth`, a gap apart, and centred on the band. A band
 * too narrow for the gap drops it rather than the bars.
 */
export function barSlots(start: number, bandwidth: number, groups: number, shape?: BarShape) {
  const max = shape?.maxWidth ?? BAR_MAX
  const want = shape?.gap ?? BAR_GAP
  const gap = bandwidth / groups > want * 3 ? want : 0
  const size = Math.max(0, Math.min(max, (bandwidth - gap * (groups - 1)) / groups))
  const first = start + (bandwidth - (size * groups + gap * (groups - 1))) / 2
  return { size, at: (slot: number) => first + slot * (size + gap) }
}

/**
 * Names each bar's value end, and opens a gap where stacked segments meet.
 * Bars arrive in stacking order, so on each side of the baseline the last
 * segment of a datum is the one with an end; each segment stacked on another
 * gives up the gap at its base, never at its value end, so a stack's total
 * still reads true against the axis.
 */
function finishBars(
  marks: Mark[],
  values: (number | undefined)[][],
  horizontal: boolean,
  stacked: boolean,
  shape?: BarShape,
): Mark[] {
  const last = new Map<string, number>()
  const seen = new Set<string>()
  for (const [i, mark] of marks.entries()) {
    if (mark.kind !== 'bar') continue
    const up = (values[mark.series]?.[mark.datum] ?? 0) >= 0
    const side = `${mark.datum}${up ? '+' : '-'}`
    last.set(stacked ? side : `${i}`, i)
    if (!stacked) continue
    if (seen.has(side)) {
      const length = horizontal ? mark.width : mark.height
      const gap = Math.min(shape?.gap ?? BAR_GAP, length / 2)
      if (horizontal) mark.width -= gap
      else mark.height -= gap
      if (horizontal === up) {
        if (horizontal) mark.x += gap
        else mark.y += gap
      }
    }
    seen.add(side)
  }
  for (const i of last.values()) {
    const mark = marks[i]
    if (mark?.kind !== 'bar') continue
    const up = (values[mark.series]?.[mark.datum] ?? 0) >= 0
    mark.end = horizontal ? (up ? 'right' : 'left') : up ? 'top' : 'bottom'
  }
  return marks
}

/**
 * A bar's outline with its value end rounded and its base square, so it
 * still stands on the baseline. The radius shrinks for a bar too small for it.
 */
export function barPath(
  x: number,
  y: number,
  width: number,
  height: number,
  end: BarEnd,
  radius = 4,
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  const [right, bottom] = [x + width, y + height]
  const p = (points: (readonly [number, number])[], arcs: number[]) =>
    `${points
      .map(([px, py], i) =>
        arcs.includes(i)
          ? `A${round(r)},${round(r)} 0 0 1 ${round(px)},${round(py)}`
          : `${i ? 'L' : 'M'}${round(px)},${round(py)}`,
      )
      .join('')}Z`
  // Clockwise from the base, with an arc into each corner at the end.
  switch (end) {
    case 'top':
      return p(
        [
          [x, bottom],
          [x, y + r],
          [x + r, y],
          [right - r, y],
          [right, y + r],
          [right, bottom],
        ],
        [2, 4],
      )
    case 'bottom':
      return p(
        [
          [right, y],
          [right, bottom - r],
          [right - r, bottom],
          [x + r, bottom],
          [x, bottom - r],
          [x, y],
        ],
        [2, 4],
      )
    case 'right':
      return p(
        [
          [x, y],
          [right - r, y],
          [right, y + r],
          [right, bottom - r],
          [right - r, bottom],
          [x, bottom],
        ],
        [2, 4],
      )
    case 'left':
      return p(
        [
          [right, bottom],
          [x + r, bottom],
          [x, bottom - r],
          [x, y + r],
          [x + r, y],
          [right, y],
        ],
        [2, 4],
      )
  }
}

export function nearest(centers: number[]) {
  return (x: number) => {
    let best = -1
    let distance = Number.POSITIVE_INFINITY
    for (const [i, center] of centers.entries()) {
      const d = Math.abs(center - x)
      if (d < distance) {
        distance = d
        best = i
      }
    }
    return best
  }
}

export function extent(values: (number | undefined)[][], includeZero: boolean): [number, number] {
  let lo = includeZero ? 0 : Number.POSITIVE_INFINITY
  let hi = includeZero ? 0 : Number.NEGATIVE_INFINITY
  for (const series of values)
    for (const value of series) {
      if (value === undefined) continue
      lo = Math.min(lo, value)
      hi = Math.max(hi, value)
    }
  return lo <= hi ? [lo, hi] : [0, 1]
}

/**
 * A stack's domain: positives stack up and negatives down from zero, so it
 * is the largest sum each way, not the largest value.
 */
function stackedExtent(values: (number | undefined)[][]): [number, number] {
  let lo = 0
  let hi = 0
  for (let datum = 0; datum < (values[0]?.length ?? 0); datum++) {
    let up = 0
    let down = 0
    for (const series of values) {
      const value = series[datum] ?? 0
      if (value >= 0) up += value
      else down += value
    }
    lo = Math.min(lo, down)
    hi = Math.max(hi, up)
  }
  return lo === hi ? [0, 1] : [lo, hi]
}

/**
 * Each series' band at each datum, `[from, to]` in data units: from the
 * baseline, or stacked on the series before it the way bars are. A gap has
 * no band, and adds nothing to the stack above it.
 */
function bands(
  values: (number | undefined)[][],
  stacked: boolean,
  baseline: number,
): ([number, number] | undefined)[][] {
  const up: number[] = []
  const down: number[] = []
  return values.map((column) =>
    column.map((value, datum) => {
      if (value === undefined) return undefined
      if (!stacked) return [baseline, value]
      const stack = value >= 0 ? up : down
      const from = stack[datum] ?? 0
      stack[datum] = from + value
      return [from, from + value]
    }),
  )
}

/**
 * A closed path per unbroken run of bands: along the tops, then back along
 * the bottoms. A run of one value has no width and draws nothing.
 */
export function areaPath(
  points: readonly (readonly [x: number, top: number, bottom: number] | undefined)[],
  curve: Curve = 'linear',
): string {
  let path = ''
  let run: (readonly [number, number, number])[] = []
  const close = () => {
    if (run.length > 1) {
      const top = run.map(([x, y]) => [x, y] as const)
      const bottom = run.map(([x, , y]) => [x, y] as const).reverse()
      path += `M${round(top[0]?.[0] ?? 0)},${round(top[0]?.[1] ?? 0)}${segments(top, curve)}`
      path += `L${round(bottom[0]?.[0] ?? 0)},${round(bottom[0]?.[1] ?? 0)}${segments(bottom, curve)}Z`
    }
    run = []
  }
  for (const point of points) {
    if (point) run.push(point)
    else close()
  }
  close()
  return path
}

export function barChartModel(input: BarChartInput): ChartModel {
  const categories = categoriesOf(input)
  const values = input.series.map((series) => input.data.map((row) => rowValue(row, series.key)))
  const fontSize = input.fontSize ?? 12

  const domain = input.stacked ? stackedExtent(values) : extent(values, true)
  if (input.horizontal) return horizontalBars(input, categories, values, domain)
  const { plot, y, yTicks, references, legend } = frame(input, domain)
  const band: BandScale<number> = bandScale(
    input.data.map((_, i) => i),
    [plot.x, plot.x + plot.width],
    { paddingInner: 0.2, paddingOuter: 0.1 },
  )
  const centers = input.data.map((_, i) => (band(i) as number) + band.bandwidth / 2)
  const zero = y(Math.min(Math.max(0, y.domain[0]), y.domain[1]))
  const marks: Mark[] = []
  const groups = input.stacked ? 1 : Math.max(1, values.length)

  for (let datum = 0; datum < input.data.length; datum++) {
    let up = 0
    let down = 0
    for (const [series, column] of values.entries()) {
      const value = column[datum]
      if (value === undefined) continue
      let from = 0
      let to = value
      if (input.stacked) {
        from = value >= 0 ? up : down
        to = from + value
        if (value >= 0) up = to
        else down = to
      }
      const top = Math.min(y(from), y(to))
      const height = Math.abs(y(to) - y(from))
      const slots = barSlots(band(datum) as number, band.bandwidth, groups, input.bar)
      marks.push({
        kind: 'bar',
        series,
        datum,
        x: slots.at(input.stacked ? 0 : series),
        y: input.stacked ? top : Math.min(zero, y(value)),
        width: slots.size,
        height: input.stacked ? height : Math.abs(y(value) - zero),
      })
    }
  }

  return {
    width: input.width,
    height: input.height,
    plot,
    categories,
    values,
    marks: finishBars(marks, values, false, input.stacked ?? false, input.bar),
    xTicks: xTicks(categories, centers, band.step, fontSize, input.width),
    yTicks,
    references,
    legend,
    centers,
    datumAt: nearest(centers),
  }
}

/**
 * A round step and a start for `intervals` steps that cover `lo` to `hi`:
 * the right axis' ticks, one level with each of the left axis' ticks, so
 * neither axis needs gridlines of its own. The step is 1, 2, 2.5 or 5 of a
 * power of ten, the smallest that reaches.
 */
export function alignedSteps(
  lo: number,
  hi: number,
  intervals: number,
): { start: number; step: number } {
  const top = hi > lo ? hi : lo + 1
  const raw = (top - lo) / Math.max(1, intervals)
  let power = Math.floor(Math.log10(raw))
  for (let guard = 0; guard < 40; guard++, power++)
    for (const m of [1, 2, 2.5, 5]) {
      const step = m * 10 ** power
      if (step < raw * (1 - 1e-9)) continue
      const start = Math.floor(lo / step + 1e-9) * step
      if (start + step * intervals >= top - 1e-9)
        return { start: Number(start.toPrecision(12)) + 0, step: Number(step.toPrecision(12)) }
    }
  return { start: lo, step: raw }
}

/**
 * Bars and lines over one category axis, as for revenue and its margin.
 * The bar series share each band side by side; a line runs through the
 * band centres. One y axis, so it includes zero for the bars. Bars are
 * drawn first, so every line stays visible.
 */
export function composedChartModel(input: ComposedChartInput): ChartModel {
  const categories = categoriesOf(input)
  const values = input.series.map((series) => input.data.map((row) => rowValue(row, series.key)))
  const fontSize = input.fontSize ?? 12
  const right = input.series.flatMap((entry, i) => (entry.axis === 'right' ? [i] : []))
  const left = values.filter((_, i) => !right.includes(i))
  // The key names the axis a series is read against, since its colour cannot.
  const keyed = right.length
    ? {
        ...input,
        series: input.series.map((entry) =>
          entry.axis === 'right' ? { ...entry, label: `${entry.label} (right axis)` } : entry,
        ),
      }
    : input
  const lines = input.series.flatMap((entry, i) => (entry.type === 'line' ? [i] : []))
  const endRoom = input.endLabels
    ? endLabelRoom(
        lines.map((i) => input.series[i] as ComposedSeries),
        fontSize,
      )
    : 0
  // The names take the margin's place, past the right axis' labels; a
  // reference's label goes beyond them both.
  const framed = endRoom
    ? {
        ...keyed,
        margin: {
          ...input.margin,
          right: input.margin?.right ?? endRoom + referenceRoom(input.references, fontSize),
        },
      }
    : keyed
  const leftFrame = frame(framed, extent(left.length ? left : [[0]], true))
  const axis = right.length ? rightAxis(input, right, values, leftFrame, endRoom) : undefined
  const { plot, y, yTicks, references, legend } = axis
    ? frame(
        { ...keyed, margin: { ...input.margin, right: axis.margin } },
        extent(left.length ? left : [[0]], true),
      )
    : leftFrame
  const scaleOf = (series: number) => (axis && right.includes(series) ? axis.scale(y) : y)
  const band: BandScale<number> = bandScale(
    input.data.map((_, i) => i),
    [plot.x, plot.x + plot.width],
    { paddingInner: 0.2, paddingOuter: 0.1 },
  )
  const centers = input.data.map((_, i) => (band(i) as number) + band.bandwidth / 2)
  const barSeries = input.series.flatMap((entry, i) => (entry.type === 'line' ? [] : [i]))
  const marks: Mark[] = []
  for (const [slot, series] of barSeries.entries()) {
    const sy = scaleOf(series)
    const base = sy(Math.min(Math.max(0, sy.domain[0]), sy.domain[1]))
    for (const [datum, value] of (values[series] ?? []).entries()) {
      if (value === undefined) continue
      const slots = barSlots(
        band(datum) as number,
        band.bandwidth,
        Math.max(1, barSeries.length),
        input.bar,
      )
      marks.push({
        kind: 'bar',
        series,
        datum,
        x: slots.at(slot),
        y: Math.min(base, sy(value)),
        width: slots.size,
        height: Math.abs(sy(value) - base),
      })
    }
  }
  finishBars(marks, values, false, false)
  for (const [series, entry] of input.series.entries()) {
    if (entry.type !== 'line') continue
    const sy = scaleOf(series)
    const points = (values[series] ?? []).map((value, datum) =>
      value === undefined ? undefined : ([centers[datum] as number, sy(value)] as const),
    )
    marks.push({ kind: 'line', series, ...pathOf(linePath, points, plot.width, input.curve) })
    for (const [datum, point] of points.entries())
      if (point) marks.push({ kind: 'point', series, datum, cx: point[0], cy: point[1] })
  }
  // Each line named level with its last value, read against its own axis.
  const endLabels = endRoom
    ? placeEndLabels(
        lines.flatMap((series) => {
          const column = values[series] ?? []
          for (let datum = column.length - 1; datum >= 0; datum--) {
            const value = column[datum]
            if (value !== undefined)
              return [
                { series, y: scaleOf(series)(value), text: input.series[series]?.label ?? '' },
              ]
          }
          return []
        }),
        plot,
        fontSize,
        axis?.width ?? 0,
        endRoom,
      )
    : undefined
  return {
    width: input.width,
    height: input.height,
    plot,
    categories,
    values,
    marks,
    xTicks: xTicks(categories, centers, band.step, fontSize, input.width),
    yTicks,
    references,
    legend,
    centers,
    datumAt: nearest(centers),
    ...(axis ? { rightAxis: { ticks: axis.ticks(y), series: right, width: axis.width } } : {}),
    ...(endLabels ? { endLabels } : {}),
  }
}

/**
 * The right axis: a domain for the series that name it, stepped so that
 * each of its ticks is level with one of the left axis', the room its
 * labels take, then `beyond` (end labels' room) and a reference's label
 * room, which then moves out past them rather than over them.
 */
function rightAxis(
  input: ComposedChartInput,
  right: number[],
  values: (number | undefined)[][],
  left: Frame,
  beyond: number,
) {
  const fontSize = input.fontSize ?? 12
  const gap = fontSize / 2
  const format = input.y2?.format ?? defaultFormat
  // Bars measure from zero; lines alone need not, as a rate of 2 to 5% reads best close up.
  const bars = right.some((i) => input.series[i]?.type !== 'line')
  const [lo, hi] = extent(
    right.map((i) => values[i] ?? []),
    bars,
  )
  // Map the left axis' first and last ticks onto the right's.
  const leftTicks = left.tickValues
  const first = leftTicks[0] ?? left.y.domain[0]
  const last = leftTicks.at(-1) ?? left.y.domain[1]
  const intervals = Math.max(1, leftTicks.length - 1)
  const fixed = input.y2?.domain
  const { start, step } = fixed
    ? { start: fixed[0], step: (fixed[1] - fixed[0]) / intervals }
    : alignedSteps(lo, hi, intervals)
  const end = start + step * intervals
  // Right value at a left value: linear between the two pairs of ticks.
  const toRight = (value: number) =>
    last === first ? start : start + ((value - first) / (last - first)) * (end - start)
  const labels = Array.from({ length: intervals + 1 }, (_, i) =>
    format(Number((start + i * step).toPrecision(12)) + 0),
  )
  const width = Math.ceil(
    Math.max(0, ...labels.map((label) => estimateTextWidth(label, fontSize))) +
      gap * 2 +
      (input.y2?.label ? fontSize + gap : 0),
  )
  return {
    width,
    margin: input.margin?.right ?? width + beyond + referenceRoom(input.references, fontSize),
    /** The right scale over the left one's range: right values at left positions. */
    scale(y: ValueScale): ValueScale {
      const [d0, d1] = y.domain
      return linearScale([toRight(d0), toRight(d1)], y.range as [number, number])
    },
    ticks(y: ValueScale): Tick[] {
      return leftTicks.map((value, i) => ({ position: y(value), label: labels[i] as string }))
    },
  }
}

/**
 * Bars along x. The category labels set the left margin, and the value
 * labels, centred under their ticks, set the right one, so the last label
 * is not cut off.
 */
function horizontalBars(
  input: BarChartInput,
  categories: string[],
  values: (number | undefined)[][],
  domain: [number, number],
): ChartModel {
  const fontSize = input.fontSize ?? 12
  const format = input.y?.format ?? defaultFormat
  const gap = fontSize / 2
  // At most half the chart, so a long name leaves room for the bars. A margin
  // the caller set is theirs to fill.
  const names =
    input.margin?.left === undefined
      ? categories.map((name) => fitText(name, input.width / 2, fontSize))
      : categories
  const widestCategory = Math.max(0, ...names.map((name) => estimateTextWidth(name, fontSize)))
  const left =
    input.margin?.left ?? Math.ceil(widestCategory + gap * 2 + (input.x.label ? fontSize + gap : 0))
  // The series key first, then reference labels above the plot, over their line.
  const legend = seriesLegend(input)
  const top =
    input.margin?.top ?? gap + legend.height + (input.references?.length ? fontSize * 1.4 : 0)
  const bottom = input.margin?.bottom ?? fontSize + gap * 2 + (input.y?.label ? fontSize + gap : 0)
  const plotHeight = Math.max(0, input.height - top - bottom)
  const roughWidth = Math.max(0, input.width - left - gap * 2)
  const count = Math.max(2, Math.floor(roughWidth / 80))
  const [lo, hi] = withReferences(domain, input.references)
  const [d0, d1] = input.y?.domain ?? niceDomain(lo, hi, count)
  const tickValues = linearScale([d0, d1], [0, 1]).ticks(count)
  const labels = tickValues.map(format)
  const lastLabel = estimateTextWidth(labels.at(-1) ?? '', fontSize)
  const right = input.margin?.right ?? Math.ceil(Math.max(gap * 2, lastLabel / 2 + gap))
  const plot = {
    x: left,
    y: top,
    width: Math.max(0, input.width - left - right),
    height: plotHeight,
  }
  const x = linearScale([d0, d1], [plot.x, plot.x + plot.width])
  const references = placeReferences(input.references, x)
  const band: BandScale<number> = bandScale(
    input.data.map((_, i) => i),
    [plot.y, plot.y + plot.height],
    { paddingInner: 0.2, paddingOuter: 0.1 },
  )
  const centers = input.data.map((_, i) => (band(i) as number) + band.bandwidth / 2)
  const zero = Math.min(Math.max(0, d0), d1)
  const groups = input.stacked ? 1 : Math.max(1, values.length)
  const marks: Mark[] = []
  for (const [series, column] of bands(values, input.stacked ?? false, zero).entries())
    for (const [datum, span] of column.entries()) {
      if (!span) continue
      const [a, b] = [x(span[0]), x(span[1])]
      const slots = barSlots(band(datum) as number, band.bandwidth, groups, input.bar)
      marks.push({
        kind: 'bar',
        series,
        datum,
        x: Math.min(a, b),
        y: slots.at(input.stacked ? 0 : series),
        width: Math.abs(b - a),
        height: slots.size,
      })
    }
  finishBars(marks, values, true, input.stacked ?? false, input.bar)
  // Every n-th category, so that labels a line apart do not overlap.
  const every = band.step > 0 ? Math.max(1, Math.ceil((fontSize * 1.2) / band.step)) : 1
  const yTicks: Tick[] = []
  for (let i = 0; i < categories.length; i += every)
    yTicks.push({ position: centers[i] as number, label: names[i] as string })
  return {
    width: input.width,
    height: input.height,
    plot,
    categories,
    values,
    marks,
    xTicks: tickValues.map((value, i) => ({ position: x(value), label: labels[i] as string })),
    yTicks,
    references,
    legend: legend.keys,
    centers,
    datumAt: (px, py) => nearest(centers)(py ?? px),
    horizontal: true,
  }
}

/**
 * An SVG path through `points`, broken at each gap: a missing value must
 * not be drawn as a line across it, which would show a value nobody gave.
 */
export function linePath(
  points: readonly (readonly [number, number] | undefined)[],
  curve: Curve = 'linear',
): string {
  let path = ''
  let run: (readonly [number, number])[] = []
  const close = () => {
    const [first] = run
    if (first) path += `M${round(first[0])},${round(first[1])}${segments(run, curve)}`
    run = []
  }
  for (const point of points) {
    if (point) run.push(point)
    else close()
  }
  close()
  return path
}

/**
 * What a line or an area draws of `points`: every one, or when they are
 * dense, what a thinned path keeps. A curve between values a fraction of a
 * point apart cannot be seen, so a dense path is straight.
 */
function pathOf<P extends Placed>(
  draw: (points: readonly (P | undefined)[], curve?: Curve) => string,
  points: readonly (P | undefined)[],
  width: number,
  curve: Curve | undefined,
): { path: string; dense?: true } {
  const kept = thinLine(points, width)
  return kept === points
    ? { path: draw(points, curve) }
    : { path: draw(kept, 'linear'), dense: true }
}

type Point = readonly [number, number]

/** The path from `run[0]` on through the rest, straight or curved. */
function segments(run: readonly Point[], curve: Curve): string {
  if (curve === 'linear' || run.length < 3)
    return run
      .slice(1)
      .map(([x, y]) => `L${round(x)},${round(y)}`)
      .join('')
  const slopes = monotoneSlopes(run)
  let path = ''
  for (let i = 1; i < run.length; i++) {
    const [x0, y0] = run[i - 1] as Point
    const [x1, y1] = run[i] as Point
    const third = (x1 - x0) / 3
    const c0 = [x0 + third, y0 + third * (slopes[i - 1] as number)]
    const c1 = [x1 - third, y1 - third * (slopes[i] as number)]
    path += `C${round(c0[0] as number)},${round(c0[1] as number)} ${round(c1[0] as number)},${round(c1[1] as number)} ${round(x1)},${round(y1)}`
  }
  return path
}

/**
 * The tangent at each point of a monotone cubic (Fritsch and Carlson, as
 * d3's `curveMonotoneX` chooses it): zero at a peak or a dip, and never
 * steep enough to carry the curve past a neighbour's value. It works with x
 * running either way, so an area's lower edge can be drawn back along it.
 */
export function monotoneSlopes(run: readonly Point[]): number[] {
  const n = run.length
  const h: number[] = []
  const secant: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = run[i] as Point
    const [x1, y1] = run[i + 1] as Point
    h.push(x1 - x0)
    secant.push(x1 === x0 ? 0 : (y1 - y0) / (x1 - x0))
  }
  const slopes = new Array<number>(n).fill(0)
  for (let i = 1; i < n - 1; i++) {
    const [s0, s1] = [secant[i - 1] as number, secant[i] as number]
    const [h0, h1] = [h[i - 1] as number, h[i] as number]
    const p = h0 + h1 === 0 ? 0 : (s0 * h1 + s1 * h0) / (h0 + h1)
    slopes[i] =
      (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0
  }
  // An end has one neighbour: the tangent a quadratic through it would take.
  slopes[0] = (3 * (secant[0] as number) - (slopes[1] as number)) / 2
  slopes[n - 1] = (3 * (secant[n - 2] as number) - (slopes[n - 2] as number)) / 2
  return slopes
}

const round = (value: number) => Math.round(value * 100) / 100

/** The room end labels take right of the plot: a gap, a swatch, a gap, the widest name and a gap. */
function endLabelRoom(series: readonly ChartSeries[], fontSize: number): number {
  const widest = Math.max(0, ...series.map((entry) => estimateTextWidth(entry.label, fontSize)))
  return Math.ceil(fontSize * 2.25 + widest)
}

/**
 * The names at the heights wanted, spread a line apart inside the plot,
 * their swatches starting a gap past the plot and `offset` (a right
 * axis' labels).
 */
function placeEndLabels(
  ends: readonly { series: number; y: number; text: string }[],
  plot: { x: number; y: number; width: number; height: number },
  fontSize: number,
  offset: number,
  width: number,
): NonNullable<ChartModel['endLabels']> {
  const at = spreadLabels(
    ends.map((end) => end.y),
    fontSize * 1.2,
    plot.y,
    plot.y + plot.height,
  )
  const x = round(plot.x + plot.width + offset + fontSize / 2)
  return { labels: ends.map((end, i) => ({ ...end, x, y: at[i] as number })), width }
}

/**
 * `wanted` heights spread at least `spacing` apart, each as near its own as
 * that allows, inside `top` to `bottom`: two lines ending close together
 * get names a line apart rather than one over the other. Returned in the
 * order given.
 */
export function spreadLabels(
  wanted: readonly number[],
  spacing: number,
  top: number,
  bottom: number,
): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i)
  const placed = order.map((entry) => Math.min(Math.max(entry.y, top), bottom))
  // Down from the top, each at least a line below the one above; then up
  // from the bottom, so the last are not pushed out of the chart.
  for (let k = 1; k < placed.length; k++)
    placed[k] = Math.max(placed[k] as number, (placed[k - 1] as number) + spacing)
  const last = placed.length - 1
  if (last >= 0) placed[last] = Math.min(placed[last] as number, bottom)
  for (let k = last - 1; k >= 0; k--)
    placed[k] = Math.min(placed[k] as number, (placed[k + 1] as number) - spacing)
  const out = new Array<number>(wanted.length)
  for (const [k, entry] of order.entries()) out[entry.i] = round(placed[k] as number)
  return out
}

export function lineChartModel(input: LineChartInput): ChartModel {
  return pointChart(input, undefined)
}

/**
 * Lines with the band under each filled. Unstacked, the bands run down to
 * zero, so zero is in the domain; stacked, each line is the running total
 * and the table still reads each series' own value.
 */
export function areaChartModel(input: AreaChartInput): ChartModel {
  return pointChart(input, input.stacked ?? false)
}

/** Line and Area: one point per datum, a line through each series, and for Area its bands. */
function pointChart(input: LineChartInput, area: boolean | undefined): ChartModel {
  const names = dateNames(input)
  const categories = names ? [] : categoriesOf(input)
  const values = input.series.map((series) => input.data.map((row) => rowValue(row, series.key)))
  const fontSize = input.fontSize ?? 12
  const log = area === undefined && input.y?.scale === 'log'
  const drawn = log ? positive(values) : values
  const domain =
    area === undefined ? extent(drawn, false) : area ? stackedExtent(values) : extent(values, true)
  const endRoom = input.endLabels ? endLabelRoom(input.series, fontSize) : 0
  // The names take the margin's place; a reference's label goes beyond them.
  const framed = endRoom
    ? {
        ...input,
        margin: {
          ...input.margin,
          right: input.margin?.right ?? endRoom + referenceRoom(input.references, fontSize),
        },
      }
    : input
  const { plot, y, yTicks, references, legend } = frame(framed, domain, log)
  const placed = input.x.type === 'time' ? timeAxis(input, plot, fontSize) : undefined
  const x: BandScale<number> = pointScale(
    input.data.map((_, i) => i),
    [plot.x, plot.x + plot.width],
    { padding: 0.5 },
  )
  const centers = placed?.centers ?? input.data.map((_, i) => x(i) as number)
  const marks: Mark[] = []
  const baseline = Math.min(Math.max(0, y.domain[0]), y.domain[1])
  const spans = bands(drawn, area ?? false, baseline)
  // Bands first, so every line and dot is drawn over every fill.
  if (area !== undefined)
    for (const [series, column] of spans.entries())
      marks.push({
        kind: 'area',
        series,
        ...pathOf(
          areaPath,
          column.map((span, datum) =>
            span ? ([centers[datum] as number, y(span[1]), y(span[0])] as const) : undefined,
          ),
          plot.width,
          input.curve,
        ),
        opacity: area ? 0.7 : 0.25,
      })
  for (const [series, column] of spans.entries()) {
    const points = column.map((span, datum) =>
      span === undefined ? undefined : ([centers[datum] as number, y(span[1])] as const),
    )
    marks.push({ kind: 'line', series, ...pathOf(linePath, points, plot.width, input.curve) })
    for (const [datum, point] of points.entries())
      if (point) marks.push({ kind: 'point', series, datum, cx: point[0], cy: point[1] })
  }
  // Each series named level with its last value, or a stacked band at the
  // middle of its last thickness, as its top edge is the next band's floor.
  // A series with no value has no name.
  const endLabels = endRoom
    ? placeEndLabels(
        spans.flatMap((column, series) => {
          for (let datum = column.length - 1; datum >= 0; datum--) {
            const span = column[datum]
            if (span && Number.isFinite(centers[datum]))
              return [
                {
                  series,
                  y: area ? (y(span[0]) + y(span[1])) / 2 : y(span[1]),
                  text: input.series[series]?.label ?? '',
                },
              ]
          }
          return []
        }),
        plot,
        fontSize,
        0,
        endRoom,
      )
    : undefined
  return {
    width: input.width,
    height: input.height,
    plot,
    get categories() {
      return names?.all() ?? categories
    },
    ...(names ? { names } : {}),
    values,
    marks,
    xTicks: placed?.ticks ?? xTicks(categories, centers, x.step, fontSize, input.width),
    yTicks,
    references,
    legend,
    centers,
    datumAt: nearest(centers),
    ...(log ? { log } : {}),
    ...(endLabels ? { endLabels } : {}),
  }
}

/** On a log axis zero and below have no place: drawn as gaps, still read as given. */
export function positive(values: (number | undefined)[][]): (number | undefined)[][] {
  return values.map((column) =>
    column.map((value) => (value !== undefined && value > 0 ? value : undefined)),
  )
}

/**
 * Where each row sits on a time axis, and the calendar ticks. A row with
 * no time has no place: it is not drawn, and the table still reads it.
 */
function timeAxis(input: ChartInput, plot: ChartModel['plot'], fontSize: number) {
  const times = input.data.map((row) => timeValue(row[input.x.key]))
  const domain = timeDomain(times)
  if (!domain) return { centers: times.map(() => Number.NaN), ticks: [] }
  const x = linearScale(domain, [plot.x, plot.x + plot.width])
  const count = Math.max(2, Math.floor(plot.width / (fontSize * 7)))
  const ticks = timeTicks(domain[0], domain[1], count, input.x.timeZone, input.x.locale).map(
    (tick) => ({ position: x(tick.value), label: tick.label }),
  )
  return {
    centers: times.map((ms) => (ms === undefined ? Number.NaN : x(ms))),
    ticks: spacedTicks(ticks, fontSize, input.width),
  }
}
