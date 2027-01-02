/**
 * Pure editable data grid state, validation, history, and TSV copy/paste model (#3177).
 *
 * Designed for structured tabular editing (typed cells, undo/redo, rectangular
 * range copy/paste) without a spreadsheet formula engine.
 */

import { englishHozoMessagesFrom, type HozoMessageResolver, hozoDataGridMessages } from '@hozo/core'

/** Not exported by the package: the words of this component. */
export type DataGridMessageKey = keyof typeof hozoDataGridMessages

const english = englishHozoMessagesFrom(hozoDataGridMessages)

/** `null` is a number or a choice left empty, in a column that is `optional`. */
export type DataGridCellValue = string | number | boolean | null
export type DataGridRow = Record<string, DataGridCellValue>
export type DataGridColumnType = 'text' | 'number' | 'select' | 'boolean'

export interface DataGridColumn<Row extends DataGridRow = DataGridRow> {
  /** Property key in each row object. */
  key: keyof Row & string
  /** Header text shown for this column. */
  header: string
  /** Cell data type & editor kind. Defaults to `'text'`. */
  type?: DataGridColumnType
  /** Allowed choices when `type === 'select'`. */
  options?: readonly string[]
  /** Whether cells in this column can be edited. Defaults to `true`. */
  editable?: boolean
  /** Whether a `number` or `select` cell can be left empty, which is `null`. Text always can. */
  optional?: boolean
  /** Alignment for text/numbers (`'end'` recommended for numbers). */
  align?: 'start' | 'center' | 'end'
  /** Optional custom validation; return an error message string or `null` if valid. */
  validate?: (value: DataGridCellValue, row: Row) => string | null
}

export interface DataGridCellCoord {
  row: number
  col: number
}

export interface DataGridRange {
  start: DataGridCellCoord
  end: DataGridCellCoord
}

export interface DataGridNormalizedRange {
  minRow: number
  maxRow: number
  minCol: number
  maxCol: number
}

export interface DataGridHistory<Row extends DataGridRow = DataGridRow> {
  past: readonly (readonly Row[])[]
  present: readonly Row[]
  future: readonly (readonly Row[])[]
}

export interface DataGridPasteResult<Row extends DataGridRow = DataGridRow> {
  rows: Row[]
  updatedCells: number
  errors: string[]
}

/** Normalizes a rectangular cell selection so `min <= max` on both axes. */
export function normalizeGridRange(range: DataGridRange): DataGridNormalizedRange {
  return {
    minRow: Math.min(range.start.row, range.end.row),
    maxRow: Math.max(range.start.row, range.end.row),
    minCol: Math.min(range.start.col, range.end.col),
    maxCol: Math.max(range.start.col, range.end.col),
  }
}

/** Moves an active cell coordinate within grid bounds. */
export function moveGridCell(
  current: DataGridCellCoord,
  direction: 'up' | 'down' | 'left' | 'right',
  rowCount: number,
  colCount: number,
): DataGridCellCoord {
  if (rowCount <= 0 || colCount <= 0) return { row: 0, col: 0 }
  const maxRow = rowCount - 1
  const maxCol = colCount - 1
  const r = Math.min(Math.max(current.row, 0), maxRow)
  const c = Math.min(Math.max(current.col, 0), maxCol)
  if (direction === 'up') return { row: Math.max(0, r - 1), col: c }
  if (direction === 'down') return { row: Math.min(maxRow, r + 1), col: c }
  if (direction === 'left') return { row: r, col: Math.max(0, c - 1) }
  return { row: r, col: Math.min(maxCol, c + 1) }
}

/** Where a key goes from a cell, or `null` when it is not one that moves. */
export function gridCellAtKey(
  current: DataGridCellCoord,
  key: string,
  rowCount: number,
  colCount: number,
  { rtl = false, ctrl = false }: { rtl?: boolean; ctrl?: boolean } = {},
): DataGridCellCoord | null {
  const step = (direction: 'up' | 'down' | 'left' | 'right') =>
    ctrl ? null : moveGridCell(current, direction, rowCount, colCount)
  // Columns run the other way in right-to-left text, and an arrow goes where it points.
  if (key === 'ArrowLeft') return step(rtl ? 'right' : 'left')
  if (key === 'ArrowRight') return step(rtl ? 'left' : 'right')
  if (key === 'ArrowUp') return step('up')
  if (key === 'ArrowDown') return step('down')
  if (key === 'Home') return { row: ctrl ? 0 : current.row, col: 0 }
  if (key === 'End') return { row: ctrl ? rowCount - 1 : current.row, col: colCount - 1 }
  return null
}

/** Coerces a raw string input into the column's typed value, returning an error if invalid. */
export function parseGridCellInput<Row extends DataGridRow>(
  raw: string,
  column: DataGridColumn<Row>,
  row: Row,
  say: HozoMessageResolver<DataGridMessageKey> = english,
): { ok: true; value: DataGridCellValue } | { ok: false; error: string } {
  const type = column.type ?? 'text'
  const checked = (parsed: DataGridCellValue) => {
    const error = column.validate?.(parsed, row)
    return error ? ({ ok: false, error } as const) : ({ ok: true, value: parsed } as const)
  }
  let value: DataGridCellValue = raw
  if (type === 'number') {
    const trimmed = raw.trim()
    if (trimmed === '' && column.optional) return checked(null)
    if (trimmed === '')
      return { ok: false, error: say('hozo.dataGrid.needsNumber', { column: column.header }) }
    const num = Number(trimmed)
    if (!Number.isFinite(num))
      return { ok: false, error: say('hozo.dataGrid.notNumber', { column: column.header }) }
    value = num
  } else if (type === 'boolean') {
    const lower = raw.trim().toLowerCase()
    if (lower === 'true' || lower === '1' || lower === 'yes') value = true
    else if (lower === 'false' || lower === '0' || lower === 'no') value = false
    else return { ok: false, error: say('hozo.dataGrid.notBoolean', { column: column.header }) }
  } else if (type === 'select') {
    if (raw === '' && column.optional) return checked(null)
    if (column.options && column.options.length > 0 && !column.options.includes(raw)) {
      return {
        ok: false,
        error: say('hozo.dataGrid.notOption', {
          column: column.header,
          options: column.options.join(', '),
        }),
      }
    }
    value = raw
  }

  return checked(value)
}

/** Formats a cell value as display text / TSV token. */
export function formatGridCellValue(value: DataGridCellValue | undefined): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

/** Creates an undo/redo history snapshot wrapper. */
export function createGridHistory<Row extends DataGridRow>(
  initial: readonly Row[],
): DataGridHistory<Row> {
  return { past: [], present: initial, future: [] }
}

/** Pushes a new row snapshot onto the history stack (capped at `limit`, default 50). */
export function pushGridHistory<Row extends DataGridRow>(
  history: DataGridHistory<Row>,
  next: readonly Row[],
  limit = 50,
): DataGridHistory<Row> {
  const past = [...history.past, history.present].slice(-Math.max(1, limit))
  return { past, present: next, future: [] }
}

/** Steps one snapshot backward in history. */
export function undoGridHistory<Row extends DataGridRow>(
  history: DataGridHistory<Row>,
): DataGridHistory<Row> {
  if (history.past.length === 0) return history
  const previous = history.past[history.past.length - 1]
  if (!previous) return history
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  }
}

/** Steps one snapshot forward in history. */
export function redoGridHistory<Row extends DataGridRow>(
  history: DataGridHistory<Row>,
): DataGridHistory<Row> {
  if (history.future.length === 0) return history
  const [next, ...rest] = history.future
  if (!next) return history
  return {
    past: [...history.past, history.present],
    present: next,
    future: rest,
  }
}

/** Serializes a rectangular range of rows/columns to tab-separated values (TSV). */
export function serializeGridTsv<Row extends DataGridRow>(
  rows: readonly Row[],
  columns: readonly DataGridColumn<Row>[],
  range?: DataGridRange,
): string {
  if (rows.length === 0 || columns.length === 0) return ''
  const norm = range
    ? normalizeGridRange(range)
    : { minRow: 0, maxRow: rows.length - 1, minCol: 0, maxCol: columns.length - 1 }
  const out: string[] = []
  for (let r = Math.max(0, norm.minRow); r <= Math.min(rows.length - 1, norm.maxRow); r++) {
    const row = rows[r]
    if (!row) continue
    const cells: string[] = []
    for (let c = Math.max(0, norm.minCol); c <= Math.min(columns.length - 1, norm.maxCol); c++) {
      const col = columns[c]
      if (!col) continue
      cells.push(formatGridCellValue(row[col.key]).replace(/[\t\r\n]+/g, ' '))
    }
    out.push(cells.join('\t'))
  }
  return out.join('\n')
}

/** Parses tab-separated values (TSV) into a 2D string matrix. */
export function parseGridTsv(tsv: string): string[][] {
  const cleaned = tsv.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (!cleaned) return []
  const lines = cleaned.split('\n')
  if (lines.length > 1 && lines.at(-1) === '') lines.pop()
  return lines.map((line) => line.split('\t'))
}

/** Applies a TSV paste starting at `anchor`, respecting column types, editability, and validation. */
export function applyTsvPaste<Row extends DataGridRow>(
  rows: readonly Row[],
  columns: readonly DataGridColumn<Row>[],
  anchor: DataGridCellCoord,
  tsv: string,
  say: HozoMessageResolver<DataGridMessageKey> = english,
): DataGridPasteResult<Row> {
  const matrix = parseGridTsv(tsv)
  const nextRows = rows.map((row) => ({ ...row }))
  const errors: string[] = []
  let updatedCells = 0

  for (let rOffset = 0; rOffset < matrix.length; rOffset++) {
    const r = anchor.row + rOffset
    if (r < 0 || r >= nextRows.length) continue
    const matrixRow = matrix[rOffset]
    const targetRow = nextRows[r]
    if (!matrixRow || !targetRow) continue
    for (let cOffset = 0; cOffset < matrixRow.length; cOffset++) {
      const c = anchor.col + cOffset
      if (c < 0 || c >= columns.length) continue
      const column = columns[c]
      if (!column || column.editable === false) continue
      const raw = matrixRow[cOffset] ?? ''
      const parsed = parseGridCellInput(raw, column, targetRow, say)
      if (!parsed.ok) {
        errors.push(
          say('hozo.dataGrid.refusedCell', {
            row: r + 1,
            column: column.header,
            reason: parsed.error,
          }),
        )
        continue
      }
      ;(targetRow as DataGridRow)[column.key] = parsed.value
      updatedCells++
    }
  }

  return { rows: nextRows, updatedCells, errors }
}
