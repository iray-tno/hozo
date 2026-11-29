// Heatmap layout (#2436): a grid of cells, a row of the grid per row of the
// data and a column per entry of `columns`, each cell as strong as its
// value on one sequential scale. It returns the same `ChartModel` as the
// other charts with one datum per cell, in reading order (a row left to
// right, then the next), and one series, the value, so the tooltip, the
// sentence ("Tue, 14:00. Visits: 42.") and the active datum need nothing
// new. What only a heatmap has, its rows, its columns and its scale, is in
// `grid`; the table reads it back as the grid it is.

import {
  type ChartModel,
  type ChartSeries,
  type ChartXAxis,
  categoriesOf,
  defaultFormat,
  estimateTextWidth,
  type Mark,
  rowValue,
} from './model.ts'

export interface HeatmapValue {
  /** What a cell's number is, read with it: "Visits: 42". */
  label: string
  format?: (value: number) => string
  /**
   * The values at the scale's two ends; otherwise the data's lowest and
   * highest. A value outside it is drawn at the nearer end and still read.
   */
  domain?: readonly [number, number]
}

/** One column of the grid: the field each row holds it in, and its name. */
export interface HeatmapColumn {
  key: string
  label: string
}

export interface HeatmapChartInput {
  /** The grid's rows, in order, top to bottom. */
  data: readonly Record<string, unknown>[]
  /** The field naming each row, and the header of the rows' column in the table. */
  x: ChartXAxis
  /** The grid's columns, in order, left to right. */
  columns: readonly HeatmapColumn[]
  value: HeatmapValue
  width: number
  height: number
  fontSize?: number
}

export interface Grid {
  rows: string[]
  columns: string[]
  /** The value at each end of the scale. */
  domain: [number, number]
  /** The rows' names, right-aligned left of their rows, every one that fits. */
  rowLabels: { row: number; x: number; y: number; text: string }[]
  /** The columns' names under the grid, every one that fits. */
  columnLabels: { column: number; x: number; y: number; text: string }[]
  /** The scale above the grid: its steps from weakest to strongest, and its ends' values. */
  scale: {
    y: number
    height: number
    steps: { x: number; width: number; level: number }[]
    low: { x: number; text: string }
    high: { x: number; text: string }
  }
}

export type HeatmapModel = ChartModel & { grid: Grid }

/** Between cells, so each reads as one: the surface shows through. */
const GAP = 2
/** The scale's steps; enough to read as a ramp, few enough to tell apart. */
const STEPS = 5
const round = (value: number) => Math.round(value * 100) / 100

/**
 * How strong a value is drawn, 0 to 1 along the scale. The renderer turns
 * it into the palette's first colour at that strength over the surface, so
 * one level reads on a light page and a dark one.
 */
export function cellLevel(value: number, [lo, hi]: readonly [number, number]): number {
  if (hi <= lo) return 1
  return Math.max(0, Math.min(1, (value - lo) / (hi - lo)))
}

export function heatmapChartModel(input: HeatmapChartInput): HeatmapModel {
  const fontSize = input.fontSize ?? 12
  const format = input.value.format ?? defaultFormat
  const rows = categoriesOf({ ...input, series: [] })
  const columns = input.columns.map((column) => column.label)
  const rowCount = rows.length
  const columnCount = columns.length
  const cells: (number | undefined)[] = []
  const categories: string[] = []
  for (const [r, row] of input.data.entries())
    for (const [c, column] of input.columns.entries()) {
      cells.push(rowValue(row, column.key))
      categories.push(`${rows[r]}, ${columns[c]}`)
    }

  let lo = Number.POSITIVE_INFINITY
  let hi = Number.NEGATIVE_INFINITY
  for (const value of cells) {
    if (value === undefined) continue
    lo = Math.min(lo, value)
    hi = Math.max(hi, value)
  }
  if (lo > hi) [lo, hi] = [0, 0]
  const domain: [number, number] = input.value.domain
    ? [input.value.domain[0], input.value.domain[1]]
    : [lo, hi]

  // Row names left of the grid, column names under it, the scale above.
  const gap = fontSize / 2
  const lineHeight = fontSize * 1.4
  const top = lineHeight + gap
  const bottom = lineHeight
  const plotHeight = Math.max(0, input.height - top - bottom)
  // Every k-th row's name, k the fewest that keeps them a line apart: at
  // hundreds of rows a name per row is a smear, and each is a text element
  // to lay out on React Native.
  const everyRow = rowCount > 0 ? Math.max(1, Math.ceil(lineHeight / (plotHeight / rowCount))) : 1
  const named = rows.flatMap((text, row) => (row % everyRow === 0 ? [{ row, text }] : []))
  // The width is an estimate; a gap more on the outside keeps a wide name off the edge.
  const left = Math.max(0, ...named.map(({ text }) => estimateTextWidth(text, fontSize))) + gap * 2
  const plot = {
    x: round(left),
    y: round(top),
    width: Math.max(0, input.width - left),
    height: plotHeight,
  }
  const cellWidth = columnCount > 0 ? plot.width / columnCount : 0
  const cellHeight = rowCount > 0 ? plot.height / rowCount : 0
  // A cell too small for the gap is drawn edge to edge rather than not at all.
  const gapX = cellWidth > GAP * 3 ? GAP : 0
  const gapY = cellHeight > GAP * 3 ? GAP : 0

  const marks: Mark[] = []
  const centers: number[] = []
  for (let r = 0; r < rowCount; r++)
    for (let c = 0; c < columnCount; c++) {
      const datum = r * columnCount + c
      const x = plot.x + c * cellWidth
      centers.push(round(x + cellWidth / 2))
      const value = cells[datum]
      // A cell with no value is left empty; the table reads it as one.
      if (value === undefined) continue
      marks.push({
        kind: 'tile',
        series: 0,
        datum,
        x: round(x + gapX / 2),
        y: round(plot.y + r * cellHeight + gapY / 2),
        width: round(Math.max(0, cellWidth - gapX)),
        height: round(Math.max(0, cellHeight - gapY)),
        level: cellLevel(value, domain),
      })
    }

  const rowLabels = named.map(({ text, row }) => ({
    row,
    x: round(plot.x - gap),
    y: round(plot.y + (row + 0.5) * cellHeight + fontSize * 0.35),
    text,
  }))
  // Every k-th column's name, k the fewest that keeps them a gap apart.
  const widest = Math.max(0, ...columns.map((text) => estimateTextWidth(text, fontSize)))
  const every = cellWidth > 0 ? Math.max(1, Math.ceil((widest + gap) / cellWidth)) : 1
  const columnLabels = columns.flatMap((text, column) =>
    column % every === 0
      ? [
          {
            column,
            x: round(plot.x + (column + 0.5) * cellWidth),
            y: round(plot.y + plot.height + fontSize * 1.1),
            text,
          },
        ]
      : [],
  )

  const lowText = format(domain[0])
  const highText = format(domain[1])
  const stepWidth = fontSize * 1.5
  const lowWidth = estimateTextWidth(lowText, fontSize)
  const rampX = plot.x + lowWidth + gap
  const scale = {
    y: 0,
    height: round(fontSize),
    steps: Array.from({ length: STEPS }, (_, i) => ({
      x: round(rampX + i * stepWidth),
      width: round(stepWidth - GAP),
      level: round(i / (STEPS - 1)),
    })),
    low: { x: round(plot.x), text: lowText },
    high: { x: round(rampX + STEPS * stepWidth + gap / 2), text: highText },
  }

  return {
    width: input.width,
    height: input.height,
    plot,
    categories,
    values: [cells],
    marks,
    xTicks: [],
    yTicks: [],
    centers,
    datumAt(x: number, y = plot.y) {
      if (cellWidth <= 0 || cellHeight <= 0) return -1
      const c = Math.floor((x - plot.x) / cellWidth)
      const r = Math.floor((y - plot.y) / cellHeight)
      if (c < 0 || c >= columnCount || r < 0 || r >= rowCount) return -1
      return r * columnCount + c
    },
    grid: { rows, columns, domain, rowLabels, columnLabels, scale },
    references: [],
  }
}

/**
 * Where a key moves the active cell. Right and Left go in reading order and
 * run on into the next row and back, so one direction visits every cell, as
 * a Native swipe does; Down and Up keep the column. Home and End are the
 * row's ends, Page Down and Up a tenth of the rows.
 */
export function gridStep(
  key: string,
  active: number | undefined,
  rows: number,
  columns: number,
): number | undefined {
  const count = rows * columns
  if (count === 0) return undefined
  if (active === undefined) {
    if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'End') return count - 1
    return ['ArrowRight', 'ArrowDown', 'Home', 'PageDown'].includes(key) ? 0 : undefined
  }
  const row = Math.floor(active / columns)
  const column = active % columns
  const pageRows = Math.max(1, Math.round(rows / 10))
  const at = (r: number) => Math.max(0, Math.min(rows - 1, r)) * columns + column
  switch (key) {
    case 'ArrowRight':
      return Math.min(count - 1, active + 1)
    case 'ArrowLeft':
      return Math.max(0, active - 1)
    case 'ArrowDown':
      return at(row + 1)
    case 'ArrowUp':
      return at(row - 1)
    case 'PageDown':
      return at(row + pageRows)
    case 'PageUp':
      return at(row - pageRows)
    case 'Home':
      return row * columns
    case 'End':
      return row * columns + columns - 1
    default:
      return undefined
  }
}

export interface PivotFields {
  /** The field naming each record's row. */
  row: string
  /** The field naming each record's column. */
  column: string
  /** The field holding each record's value. */
  value: string
}

/**
 * Long records, one per cell (`{ day: 'Tue', hour: '14:00', visits: 42 }`),
 * as the rows and columns `HeatmapChart` takes. Rows and columns keep the
 * order they first appear in; a cell given twice keeps the last value, and
 * one never given is a gap.
 */
export function pivotRows(
  records: readonly Record<string, unknown>[],
  fields: PivotFields,
): { data: Record<string, unknown>[]; columns: HeatmapColumn[] } {
  const rows = new Map<string, Record<string, unknown>>()
  const columns = new Map<string, HeatmapColumn>()
  for (const record of records) {
    const rowName = String(record[fields.row] ?? '')
    const columnName = String(record[fields.column] ?? '')
    let column = columns.get(columnName)
    if (!column) {
      // A key of its own, so a column named like the row field cannot overwrite it.
      column = { key: `c${columns.size}`, label: columnName }
      columns.set(columnName, column)
    }
    let row = rows.get(rowName)
    if (!row) {
      row = { [fields.row]: rowName }
      rows.set(rowName, row)
    }
    row[column.key] = record[fields.value]
  }
  return { data: [...rows.values()], columns: [...columns.values()] }
}

/** The one series a heatmap's cells are read as. */
export function heatmapSeries(value: HeatmapValue): ChartSeries[] {
  return [{ key: 'value', label: value.label, format: value.format }]
}
