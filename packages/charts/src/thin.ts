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
