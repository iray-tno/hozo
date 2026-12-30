/**
 * An editable data grid for Web and React Native (#3177).
 *
 * Supports typed cells (`text`, `number`, `select`, `boolean`), per-cell
 * validation, active cell navigation, undo/redo history, and TSV copy/paste
 * without a spreadsheet formula engine. Built on `@hozo/core` primitives and
 * `@hozo/ui` semantic tokens so Web and React Native share the exact same model.
 */

import { cx, Pressable, ScrollView, Section, Text, View } from '@hozo/core'
import { hozoFieldKey } from '@hozo/form'
import { useEffect, useRef, useState } from 'react'
import { HozoButton } from './button.tsx'
import {
  applyTsvPaste,
  createGridHistory,
  type DataGridCellCoord,
  type DataGridColumn,
  type DataGridRow,
  formatGridCellValue,
  moveGridCell,
  parseGridCellInput,
  pushGridHistory,
  redoGridHistory,
  serializeGridTsv,
  undoGridHistory,
} from './data-grid-model.ts'
import { HozoInput } from './input.tsx'
import { HozoBadge } from './status.tsx'
import { HozoCheckbox } from './toggle.tsx'

export type {
  DataGridCellCoord,
  DataGridCellValue,
  DataGridColumn,
  DataGridColumnType,
  DataGridHistory,
  DataGridNormalizedRange,
  DataGridPasteResult,
  DataGridRange,
  DataGridRow,
} from './data-grid-model.ts'
export {
  applyTsvPaste,
  createGridHistory,
  formatGridCellValue,
  moveGridCell,
  normalizeGridRange,
  parseGridCellInput,
  parseGridTsv,
  pushGridHistory,
  redoGridHistory,
  serializeGridTsv,
  undoGridHistory,
} from './data-grid-model.ts'

export interface HozoDataGridProps<Row extends DataGridRow = DataGridRow> {
  /** Column schema defining types, editability, select choices, and validation. */
  columns: readonly DataGridColumn<Row>[]
  /** Controlled rows array. Pair with `onRowsChange`. */
  rows?: readonly Row[]
  /** Initial rows when uncontrolled. */
  defaultRows?: readonly Row[]
  /** Called whenever any cell edit, paste, undo, or redo changes the rows. */
  onRowsChange?: (rows: Row[]) => void
  /** Unique stable key for each row. Defaults to the row's `id` property or index fallback. */
  getRowKey?: (row: Row, index: number) => string
  /** Optional heading shown in the grid toolbar. */
  title?: string
  /** Turns off editing, undo, redo and paste. The active cell can still be moved, and the rows copied. */
  readOnly?: boolean
  /** Accessible name for the grid region. Defaults to `title` or `"Data grid"`. */
  accessibilityLabel?: string
  /** Message shown when `rows` is empty. */
  emptyMessage?: string
  /** Extra classes applied to the outer frame. */
  className?: string
}

/** What both a DOM element and a React Native one have here. */
type Focusable = { focus?: () => void }

const FRAME =
  'flex w-full flex-col overflow-hidden rounded-hozo-surface border border-hozo-border bg-hozo-surface text-sm text-hozo-text-body shadow-hozo-surface'
const TOOLBAR =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const TOOLBAR_LEFT = 'flex min-w-0 flex-row flex-wrap items-center gap-2'
const TOOLBAR_TITLE = 'text-sm font-semibold text-hozo-text'
const TOOLBAR_ACTIONS = 'flex flex-row flex-wrap items-center gap-2'
const STATUS_BAR =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border-subtle bg-hozo-surface px-3 py-2'
const STATUS_LIVE = 'flex min-w-0 flex-1 flex-col gap-1'
const STATUS_TEXT = 'text-xs text-hozo-text-muted'
const ERROR_TEXT = 'text-xs font-medium text-hozo-danger-text'

const PASTE_BOX = 'flex flex-col gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-3'
const PASTE_ACTIONS = 'flex flex-row flex-wrap items-center gap-2'

const GRID_BODY = 'flex min-w-full flex-col'
const HEADER_ROW = 'flex flex-row border-b border-hozo-border bg-hozo-surface-sunken'
const DATA_ROW = 'flex flex-row border-b border-hozo-border-subtle bg-hozo-surface'
const ROW_INDEX_HEAD =
  'flex w-12 shrink-0 items-center justify-center border-e border-hozo-border px-2 py-2 text-xs font-semibold text-hozo-text-subtle'
const ROW_INDEX_CELL =
  'flex w-12 shrink-0 items-center justify-center border-e border-hozo-border-subtle bg-hozo-surface-sunken px-2 py-2 font-mono text-xs text-hozo-text-subtle'

const COL_HEAD =
  'flex min-w-36 flex-1 flex-row items-center justify-between gap-1 border-e border-hozo-border px-3 py-2'
const COL_HEAD_TEXT = 'text-xs font-semibold text-hozo-text'
const COL_TYPE_TEXT = 'font-mono text-xs text-hozo-text-subtle'

const CELL_WRAP =
  'flex min-h-10 min-w-36 flex-1 flex-row items-center border-e border-hozo-border-subtle p-1'
const CELL_WRAP_ACTIVE =
  'flex min-h-10 min-w-36 flex-1 flex-row items-center border-e border-hozo-border-subtle bg-hozo-accent-subtle p-1'

const CELL_BTN =
  'flex min-h-8 w-full flex-row items-center rounded-hozo-inset px-2 py-1 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-hozo-focus'
const CELL_TEXT_START = 'w-full text-start text-sm text-hozo-text-body'
const CELL_TEXT_CENTER = 'w-full text-center text-sm text-hozo-text-body'
const CELL_TEXT_END = 'w-full text-end font-mono text-sm text-hozo-text-body'
const CELL_READONLY = 'flex min-h-8 w-full flex-row items-center px-2 py-1'

const EDITOR_ROW = 'flex w-full flex-row items-center gap-1'
const EDITOR_INPUT = 'min-w-0 flex-1'
const SELECT_OPTIONS = 'flex w-full flex-row flex-wrap items-center gap-1'
const CHECKBOX_CELL = 'flex min-h-8 w-full flex-row items-center justify-center px-2 py-1'
const CHECKBOX_CONTROL = 'min-h-10'
const EMPTY = 'px-4 py-6 text-center text-sm text-hozo-text-muted'

function resolveRowKey<Row extends DataGridRow>(
  row: Row,
  index: number,
  getRowKey?: (row: Row, index: number) => string,
): string {
  if (getRowKey) return getRowKey(row, index)
  if (row.id !== undefined) return String(row.id)
  return `row-${index}`
}

export function HozoDataGrid<Row extends DataGridRow = DataGridRow>({
  columns,
  rows: controlledRows,
  defaultRows = [],
  onRowsChange,
  getRowKey,
  title,
  readOnly = false,
  accessibilityLabel,
  emptyMessage = 'No rows to display.',
  className,
}: HozoDataGridProps<Row>) {
  const [history, setHistory] = useState(() => createGridHistory(controlledRows ?? defaultRows))
  const currentRows = controlledRows ?? history.present

  const [chosenCell, setActiveCell] = useState<DataGridCellCoord>({ row: 0, col: 0 })
  // Rows and columns can be taken away under it.
  const activeCell = {
    row: Math.max(0, Math.min(chosenCell.row, currentRows.length - 1)),
    col: Math.max(0, Math.min(chosenCell.col, columns.length - 1)),
  }
  const [editing, setEditing] = useState<DataGridCellCoord | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')

  // What was pressed is gone when an editor opens, and the editor is gone when it
  // closes. Focus would go with them, and a keyboard would start from the page's top.
  const editor = useRef<Focusable | null>(null)
  const activeButton = useRef<Focusable | null>(null)
  const pasteButton = useRef<Focusable | null>(null)
  const returnTo = useRef<'cell' | 'paste' | null>(null)
  useEffect(() => {
    if (returnTo.current === 'cell') activeButton.current?.focus?.()
    else if (returnTo.current === 'paste') pasteButton.current?.focus?.()
    else if (editing || pasteOpen) editor.current?.focus?.()
    returnTo.current = null
  }, [editing, pasteOpen])

  const closeEditor = () => {
    returnTo.current = 'cell'
    setEditing(null)
    setError('')
  }

  const closePaste = () => {
    returnTo.current = 'paste'
    setPasteOpen(false)
    setError('')
  }

  const commitRows = (next: Row[], message: string) => {
    setHistory((prev) => pushGridHistory({ ...prev, present: currentRows }, next))
    onRowsChange?.(next)
    setError('')
    setStatus(message)
  }

  const handleUndo = () => {
    if (history.past.length === 0) return
    const nextHistory = undoGridHistory({ ...history, present: currentRows })
    setHistory(nextHistory)
    onRowsChange?.([...nextHistory.present] as Row[])
    setEditing(null)
    setError('')
    setStatus('Undid last change.')
  }

  const handleRedo = () => {
    if (history.future.length === 0) return
    const nextHistory = redoGridHistory({ ...history, present: currentRows })
    setHistory(nextHistory)
    onRowsChange?.([...nextHistory.present] as Row[])
    setEditing(null)
    setError('')
    setStatus('Redid change.')
  }

  const startEdit = (rowIndex: number, colIndex: number) => {
    const col = columns[colIndex]
    const row = currentRows[rowIndex]
    if (!col || !row || readOnly || col.editable === false) {
      setActiveCell({ row: rowIndex, col: colIndex })
      return
    }
    setActiveCell({ row: rowIndex, col: colIndex })
    setPasteOpen(false)
    setEditing({ row: rowIndex, col: colIndex })
    setDraft(formatGridCellValue(row[col.key]))
    setError('')
  }

  const commitEdit = (rowIndex: number, colIndex: number, rawValue: string) => {
    const col = columns[colIndex]
    const row = currentRows[rowIndex]
    if (!col || !row) return
    const parsed = parseGridCellInput(rawValue, col, row)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    closeEditor()
    // Nothing to undo.
    if (parsed.value === row[col.key]) return
    const nextRows = currentRows.map((item, idx) =>
      idx === rowIndex ? ({ ...item, [col.key]: parsed.value } as Row) : { ...item },
    )
    commitRows(nextRows, `Updated row ${rowIndex + 1}, ${col.header}.`)
  }

  const toggleBoolean = (rowIndex: number, colIndex: number, nextValue: boolean) => {
    const col = columns[colIndex]
    const row = currentRows[rowIndex]
    if (!col || !row || readOnly || col.editable === false) return
    const parsed = parseGridCellInput(nextValue ? 'true' : 'false', col, row)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    const nextRows = currentRows.map((item, idx) =>
      idx === rowIndex ? ({ ...item, [col.key]: parsed.value } as Row) : { ...item },
    )
    setActiveCell({ row: rowIndex, col: colIndex })
    commitRows(
      nextRows,
      `Set row ${rowIndex + 1}, ${col.header} to ${nextValue ? 'true' : 'false'}.`,
    )
  }

  const stepActive = (direction: 'up' | 'down' | 'left' | 'right') => {
    const next = moveGridCell(activeCell, direction, currentRows.length, columns.length)
    setActiveCell(next)
    setEditing(null)
    const col = columns[next.col]
    setStatus(`Row ${next.row + 1}, ${col?.header ?? `Column ${next.col + 1}`}.`)
  }

  const handleCopyTsv = () => {
    const tsv = serializeGridTsv(currentRows, columns)
    const clipboard = (
      globalThis as { navigator?: { clipboard?: { writeText?: (t: string) => Promise<void> } } }
    ).navigator?.clipboard
    if (clipboard?.writeText) {
      void clipboard.writeText(tsv).catch(() => {})
    }
    setPasteText(tsv)
    setStatus(`Prepared TSV for ${currentRows.length} rows × ${columns.length} columns.`)
  }

  const handleApplyPaste = () => {
    if (readOnly) return
    const {
      rows: next,
      updatedCells,
      errors,
    } = applyTsvPaste(currentRows, columns, activeCell, pasteText)
    if (updatedCells > 0) {
      commitRows(
        next,
        `Pasted ${updatedCells} ${updatedCells === 1 ? 'cell' : 'cells'} starting at row ${activeCell.row + 1}, col ${activeCell.col + 1}.`,
      )
    }
    // Left open with what was typed when some of it was refused, to be put right.
    if (errors.length > 0) {
      setError(
        `${errors.length} ${errors.length === 1 ? 'cell was' : 'cells were'} not pasted. ${errors[0]}`,
      )
    } else if (updatedCells > 0) {
      closePaste()
    } else {
      setError('Nothing to paste here.')
    }
  }

  const label = accessibilityLabel ?? (title ? `Data grid: ${title}` : 'Data grid')

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={TOOLBAR}>
        <View className={TOOLBAR_LEFT}>
          {title ? <Text className={TOOLBAR_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {`${currentRows.length} ${currentRows.length === 1 ? 'row' : 'rows'}`}
          </HozoBadge>
          <HozoBadge tone="neutral">{`Cell ${activeCell.row + 1}:${activeCell.col + 1}`}</HozoBadge>
        </View>
        <View className={TOOLBAR_ACTIONS}>
          {!readOnly ? (
            <>
              <HozoButton
                size="sm"
                tone="neutral"
                disabled={history.past.length === 0}
                onPress={handleUndo}
              >
                Undo
              </HozoButton>
              <HozoButton
                size="sm"
                tone="neutral"
                disabled={history.future.length === 0}
                onPress={handleRedo}
              >
                Redo
              </HozoButton>
            </>
          ) : null}
          <HozoButton size="sm" tone="neutral" onPress={handleCopyTsv}>
            Copy TSV
          </HozoButton>
          {!readOnly ? (
            <HozoButton
              ref={pasteButton as never}
              size="sm"
              tone={pasteOpen ? 'accent' : 'neutral'}
              aria-pressed={pasteOpen}
              onPress={() => {
                if (pasteOpen) {
                  closePaste()
                  return
                }
                setEditing(null)
                setError('')
                setPasteOpen(true)
              }}
            >
              Paste TSV
            </HozoButton>
          ) : null}
        </View>
      </View>

      {pasteOpen && !readOnly ? (
        <View className={PASTE_BOX}>
          <Text className={STATUS_TEXT}>
            {`Paste tab-separated values starting at row ${activeCell.row + 1}, column ${activeCell.col + 1}:`}
          </Text>
          <HozoInput
            ref={editor as never}
            multiline
            value={pasteText}
            onChangeText={setPasteText}
            accessibilityLabel="TSV paste input"
            placeholder="Paste tab-separated rows here"
          />
          <View className={PASTE_ACTIONS}>
            <HozoButton size="sm" tone="accent" onPress={handleApplyPaste}>
              Apply paste
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={closePaste}>
              Cancel
            </HozoButton>
          </View>
        </View>
      ) : null}

      <View className={currentRows.length > 0 || error || status ? STATUS_BAR : 'hidden'}>
        <View className={STATUS_LIVE} role="status" aria-live="polite">
          {error ? <Text className={ERROR_TEXT}>{error}</Text> : null}
          {status ? <Text className={STATUS_TEXT}>{status}</Text> : null}
        </View>
        {currentRows.length > 0 && columns.length > 0 ? (
          <View className={TOOLBAR_ACTIONS} role="group" accessibilityLabel="Move the active cell">
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('up')}>
              Up
            </HozoButton>
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('down')}>
              Down
            </HozoButton>
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('left')}>
              Left
            </HozoButton>
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('right')}>
              Right
            </HozoButton>
          </View>
        ) : null}
      </View>

      {currentRows.length === 0 ? (
        <Text className={EMPTY}>{emptyMessage}</Text>
      ) : (
        <ScrollView horizontal>
          <View className={GRID_BODY} role="table">
            <View className={HEADER_ROW} role="row">
              <Text className={ROW_INDEX_HEAD} role="columnheader">
                #
              </Text>
              {columns.map((col) => (
                <View key={col.key} className={COL_HEAD} role="columnheader">
                  <Text className={COL_HEAD_TEXT}>{col.header}</Text>
                  <Text className={COL_TYPE_TEXT}>{col.type ?? 'text'}</Text>
                </View>
              ))}
            </View>

            {currentRows.map((row, rowIndex) => {
              const rowKey = resolveRowKey(row, rowIndex, getRowKey)
              return (
                <View key={rowKey} className={DATA_ROW} role="row">
                  <Text className={ROW_INDEX_CELL} role="rowheader">
                    {String(rowIndex + 1)}
                  </Text>
                  {columns.map((col, colIndex) => {
                    const isActive = activeCell.row === rowIndex && activeCell.col === colIndex
                    const isEditing =
                      editing !== null && editing.row === rowIndex && editing.col === colIndex
                    const value = row[col.key]
                    const colType = col.type ?? 'text'
                    const canEdit = !readOnly && col.editable !== false

                    return (
                      <View
                        key={`${rowKey}-${col.key}`}
                        className={isActive ? CELL_WRAP_ACTIVE : CELL_WRAP}
                        role="cell"
                      >
                        {colType === 'boolean' ? (
                          <View className={CHECKBOX_CELL}>
                            <HozoCheckbox
                              className={CHECKBOX_CONTROL}
                              checked={Boolean(value)}
                              disabled={!canEdit}
                              accessibilityLabel={`Row ${rowIndex + 1} ${col.header}`}
                              onCheckedChange={(next) =>
                                toggleBoolean(rowIndex, colIndex, next === true)
                              }
                            />
                          </View>
                        ) : isEditing && colType === 'select' && col.options ? (
                          <View className={SELECT_OPTIONS}>
                            {col.options.map((option, optionIndex) => (
                              <HozoButton
                                ref={
                                  (String(value) === option ||
                                  (optionIndex === 0 && !col.options?.includes(String(value)))
                                    ? editor
                                    : undefined) as never
                                }
                                aria-pressed={String(value) === option}
                                key={option}
                                size="sm"
                                tone={String(value) === option ? 'accent' : 'neutral'}
                                onPress={() => commitEdit(rowIndex, colIndex, option)}
                              >
                                {option}
                              </HozoButton>
                            ))}
                            <HozoButton size="sm" tone="quiet" onPress={closeEditor}>
                              Cancel
                            </HozoButton>
                          </View>
                        ) : isEditing ? (
                          <View className={EDITOR_ROW}>
                            <HozoInput
                              ref={editor as never}
                              className={EDITOR_INPUT}
                              value={draft}
                              onChangeText={setDraft}
                              // The event's text: a phone's keyboard may correct the word
                              // as it submits, before that has been rendered.
                              onSubmitEditing={(event) =>
                                commitEdit(rowIndex, colIndex, event.nativeEvent.text)
                              }
                              onKeyPress={(event) => {
                                if (hozoFieldKey(event) !== 'Escape') return
                                event.preventDefault()
                                event.stopPropagation()
                                closeEditor()
                              }}
                              aria-invalid={error ? true : undefined}
                              accessibilityLabel={`Edit row ${rowIndex + 1} ${col.header}`}
                            />
                            <HozoButton
                              size="sm"
                              tone="accent"
                              onPress={() => commitEdit(rowIndex, colIndex, draft)}
                            >
                              Save
                            </HozoButton>
                            <HozoButton size="sm" tone="quiet" onPress={closeEditor}>
                              Cancel
                            </HozoButton>
                          </View>
                        ) : canEdit ? (
                          <Pressable
                            ref={(isActive ? activeButton : undefined) as never}
                            className={CELL_BTN}
                            accessibilityRole="button"
                            accessibilityLabel={`Row ${rowIndex + 1} ${col.header}: ${formatGridCellValue(value)}`}
                            onPress={() => startEdit(rowIndex, colIndex)}
                          >
                            <Text
                              className={
                                col.align === 'end' || colType === 'number'
                                  ? CELL_TEXT_END
                                  : col.align === 'center'
                                    ? CELL_TEXT_CENTER
                                    : CELL_TEXT_START
                              }
                            >
                              {formatGridCellValue(value)}
                            </Text>
                          </Pressable>
                        ) : (
                          <View className={CELL_READONLY}>
                            <Text
                              className={
                                col.align === 'end' || colType === 'number'
                                  ? CELL_TEXT_END
                                  : col.align === 'center'
                                    ? CELL_TEXT_CENTER
                                    : CELL_TEXT_START
                              }
                            >
                              {formatGridCellValue(value)}
                            </Text>
                          </View>
                        )}
                      </View>
                    )
                  })}
                </View>
              )
            })}
          </View>
        </ScrollView>
      )}
    </Section>
  )
}

export { HozoDataGrid as DataGrid, type HozoDataGridProps as DataGridProps }
