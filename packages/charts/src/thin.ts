// Bars thinner than a point, thinned to the drawing's width. At 20,000 bars
// across 360 points a bar is under 0.02 points wide, and a column of
// pixels shows only how far the bars in it reach. Drawing one rect per
// series per point column shows the same, from a few hundred elements
// rather than thousands: on the devices 20,000 bars took 1.8-2.5 s to first
// draw, and gathering them into one path made the Android emulator slower
// still (docs/measurements/charts-scale.md).
//
// Only the drawing is thinned. The model keeps a mark per value, so the
// table, the tooltip, hit testing and the active datum read every one.

import type { Mark } from './model.ts'

type Bar = Extract<Mark, { kind: 'bar' }>
type Candle = Extract<Mark, { kind: 'candle' }>
type Tile = Extract<Mark, { kind: 'tile' }>

/** Narrower than this, in points, a bar is thinned with its neighbours. */
export const THIN_BELOW = 1

/**
 * `marks` with every bar thinner than a point replaced by one bar per
 * series per point column, reaching as far as the bars it stands for: the
 * lowest top to the highest bottom, or across for horizontal bars. Other
 * marks, and bars wide enough to see, are kept as they are and in order.
 */
export function thinBars(marks: readonly Mark[], horizontal = false): readonly Mark[] {
  const thin = (mark: Mark): mark is Bar =>
    mark.kind === 'bar' && (horizontal ? mark.height : mark.width) < THIN_BELOW
  if (!marks.some(thin)) return marks
  const columns = new Map<string, Bar>()
  const out: Mark[] = []
  for (const mark of marks) {
    if (!thin(mark)) {
      out.push(mark)
      continue
    }
    const at = Math.floor(horizontal ? mark.y : mark.x)
    const key = `${mark.series}|${at}`
    const column = columns.get(key)
    if (!column) {
      // A whole point wide, square: a rounded end has no room at this size.
      const bar: Bar = horizontal
        ? { ...mark, y: at, height: THIN_BELOW, end: undefined }
        : { ...mark, x: at, width: THIN_BELOW, end: undefined }
      columns.set(key, bar)
      out.push(bar)
      continue
    }
    if (horizontal) {
      const left = Math.min(column.x, mark.x)
      column.width = Math.max(column.x + column.width, mark.x + mark.width) - left
      column.x = left
    } else {
      const top = Math.min(column.y, mark.y)
      column.height = Math.max(column.y + column.height, mark.y + mark.height) - top
      column.y = top
    }
  }
  return out
}

/**
 * `marks` with the candles thinner than a point joined per point column
 * into the one candle of their whole period: the first open, the last
 * close, and the highest and lowest between. Others are kept as they are.
 */
export function thinCandles(marks: readonly Mark[]): readonly Mark[] {
  const thin = (mark: Mark): mark is Candle => mark.kind === 'candle' && mark.width < THIN_BELOW
  if (!marks.some(thin)) return marks
  const columns = new Map<number, Candle>()
  const out: Mark[] = []
  for (const mark of marks) {
    if (!thin(mark)) {
      out.push(mark)
      continue
    }
    const at = Math.floor(mark.x)
    const column = columns.get(at)
    if (column) {
      column.close = mark.close
      // y runs down, so the highest price is the least y.
      column.high = Math.min(column.high, mark.high)
      column.low = Math.max(column.low, mark.low)
      continue
    }
    const candle: Candle = { ...mark, x: at, width: THIN_BELOW }
    columns.set(at, candle)
    out.push(candle)
  }
  return out
}

/**
 * `marks` with every heatmap cell shorter or narrower than a point merged
 * with the cells of its series that share its point: one cell per point,
 * at the mean of their strengths, which is what the pixel would show. At
 * 20,000 cells in 24 columns a row is a quarter of a point tall. Other
 * marks, and cells large enough to see, are kept as they are and in order.
 */
export function thinTiles(marks: readonly Mark[]): readonly Mark[] {
  const thin = (mark: Mark): mark is Tile =>
    mark.kind === 'tile' && (mark.width < THIN_BELOW || mark.height < THIN_BELOW)
  if (!marks.some(thin)) return marks
  const cells = new Map<string, { tile: Tile; sum: number; count: number }>()
  const out: Mark[] = []
  for (const mark of marks) {
    if (!thin(mark)) {
      out.push(mark)
      continue
    }
    // A side a point or more keeps its place and size; a thinner one snaps to its point.
    const wide = mark.width >= THIN_BELOW
    const tall = mark.height >= THIN_BELOW
    const x = wide ? mark.x : Math.floor(mark.x)
    const y = tall ? mark.y : Math.floor(mark.y)
    const key = `${mark.series}|${x}|${y}`
    const cell = cells.get(key)
    if (cell) {
      cell.sum += mark.level
      cell.count++
      continue
    }
    const tile: Tile = {
      ...mark,
      x,
      y,
      width: wide ? mark.width : THIN_BELOW,
      height: tall ? mark.height : THIN_BELOW,
    }
    cells.set(key, { tile, sum: mark.level, count: 1 })
    out.push(tile)
  }
  for (const { tile, sum, count } of cells.values()) tile.level = sum / count
  return out
}

/** A placed value: its x, then each y drawn there, one for a line and two for a band. */
export type Placed = readonly [x: number, ...ys: number[]]

/**
 * The columns a dense line is thinned to, in points: a pixel on a screen of
 * twice the density. A column keeps four values of a line, so at most eight
 * are left to a point.
 */
const COLUMN = 0.5
/** More values to a point than thinning leaves, so it is done only where it drops some. */
export const DENSE_FROM = 4 / COLUMN

/**
 * `points` with the first, last, lowest and highest of every column kept, in
 * the order they came, when there are more than `DENSE_FROM` of them to a
 * point of `width`; `points` itself otherwise. The line through what is kept
 * covers the height it did in each column and enters and leaves it where it
 * did, so a spike of one value stays. Gaps stay too: nothing is joined
 * across one. At 100,000 values this is what lets a tooltip move over the
 * line without repainting for 180 ms (docs/measurements/charts-density.md).
 */
export function thinLine<P extends Placed>(
  points: readonly (P | undefined)[],
  width: number,
): readonly (P | undefined)[] {
  if (points.length <= width * DENSE_FROM) return points
  const out: (P | undefined)[] = []
  let from = 0
  while (from < points.length) {
    const first = points[from]
    if (!first) {
      out.push(undefined)
      while (from < points.length && !points[from]) from++
      continue
    }
    const column = Math.floor(first[0] / COLUMN)
    const ys = first.length - 1
    const keep = [from]
    let to = from
    for (let y = 1; y <= ys; y++) {
      let low = from
      let high = from
      let lowest = first[y] as number
      let highest = lowest
      let i = from + 1
      for (; i < points.length; i++) {
        const point = points[i]
        if (!point || Math.floor(point[0] / COLUMN) !== column) break
        const value = point[y] as number
        if (value < lowest) {
          lowest = value
          low = i
        } else if (value > highest) {
          highest = value
          high = i
        }
      }
      to = i - 1
      keep.push(low, high)
    }
    keep.push(to)
    keep.sort((a, b) => a - b)
    for (const [k, i] of keep.entries()) if (i !== keep[k - 1]) out.push(points[i])
    from = to + 1
  }
  return out
}
