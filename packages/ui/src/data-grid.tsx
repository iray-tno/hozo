/**
 * An editable data grid for Web and React Native (#3177).
 *
 * Supports typed cells (`text`, `number`, `select`, `boolean`), per-cell
 * validation, active cell navigation, undo/redo history, and TSV copy/paste
 * without a spreadsheet formula engine. Built on `@hozo/core` primitives and
 * `@hozo/ui` semantic tokens so Web and React Native share the exact same model.
 */

import {
  cx,
  type HozoMessageKey,
  Pressable,
  ScrollView,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import { hozoFieldKey } from '@hozo/form'
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { HozoButton } from './button.tsx'
import {
  applyTsvPaste,
  createGridHistory,
  type DataGridCellCoord,
  type DataGridColumn,
  type DataGridColumnType,
  type DataGridRow,
  formatGridCellValue,
  gridCellAtKey,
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
  gridCellAtKey,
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

/** Called on the Web alone. A React Native app's types have no DOM globals to name. */
const web = globalThis as unknown as {
  getComputedStyle: (element: unknown) => { direction: string }
  document?: { activeElement?: unknown; body?: unknown; documentElement?: unknown }
}

/** Portable timer handles: strict React Native tsconfigs omit DOM and Node globals. */
type TimerHandle = unknown
const timers = globalThis as unknown as {
  setTimeout: (fn: () => void, ms: number) => TimerHandle
  clearTimeout: (handle: TimerHandle) => void
}

/** What both a DOM element and a React Native one have here. */
type Focusable = { focus?: () => void }
type DomNode = Focusable & { contains?: (other: unknown) => boolean }

const useFocusEffect = 'document' in globalThis ? useLayoutEffect : useEffect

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
  'web:focus-visible:outline-2 web:focus-visible:-outline-offset-2 web:focus-visible:outline-hozo-focus flex min-h-10 min-w-36 flex-1 flex-row items-center border-e border-hozo-border-subtle p-1'
const CELL_ACTIVE = 'bg-hozo-accent-subtle'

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

const TYPE_NAME: Record<DataGridColumnType, HozoMessageKey> = {
  text: 'hozo.dataGrid.typeText',
  number: 'hozo.dataGrid.typeNumber',
  select: 'hozo.dataGrid.typeSelect',
  boolean: 'hozo.dataGrid.typeBoolean',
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
  emptyMessage,
  className,
}: HozoDataGridProps<Row>) {
  const say = useHozoMessage()
  const [history, setHistory] = useState(() => createGridHistory(controlledRows ?? defaultRows))
  const currentRows = controlledRows ?? history.present

  const [chosenCell, setChosenCell] = useState<{
    rowKey: string | null
    row: number
    col: number
  }>(() => {
    const initial = controlledRows ?? defaultRows
    return {
      rowKey: initial[0] !== undefined ? resolveRowKey(initial[0], 0, getRowKey) : null,
      row: 0,
      col: 0,
    }
  })
  const lastResolvedRow = useRef(0)
  // Follow the active row by its stable key across inserts and reorders. When
  // that row disappears, fall back deterministically to the same slot (or last row).
  const matchedRowIndex =
    chosenCell.rowKey !== null
      ? currentRows.findIndex(
          (row, index) => resolveRowKey(row, index, getRowKey) === chosenCell.rowKey,
        )
      : -1
  const activeCell = {
    row:
      currentRows.length === 0
        ? 0
        : matchedRowIndex !== -1
          ? matchedRowIndex
          : Math.max(0, Math.min(lastResolvedRow.current, currentRows.length - 1)),
    col: Math.max(0, Math.min(chosenCell.col, columns.length - 1)),
  }
  const setActiveCell = (next: DataGridCellCoord) => {
    const clampedRow =
      currentRows.length > 0 ? Math.max(0, Math.min(next.row, currentRows.length - 1)) : 0
    const row = currentRows[clampedRow]
    lastResolvedRow.current = clampedRow
    setChosenCell({
      rowKey: row !== undefined ? resolveRowKey(row, clampedRow, getRowKey) : null,
      row: clampedRow,
      col: next.col,
    })
  }
  const [editing, setEditing] = useState<{ rowKey: string; col: number } | null>(null)
  // Follow the edited row by its stable key and drop editing if that row disappears
  // or the grid becomes read-only so arrow-key navigation is never locked out.
  const activeEditing =
    !readOnly &&
    editing !== null &&
    editing.col >= 0 &&
    editing.col < columns.length &&
    columns[editing.col]?.editable !== false
      ? (() => {
          const row = currentRows.findIndex(
            (item, index) => resolveRowKey(item, index, getRowKey) === editing.rowKey,
          )
          return row !== -1 ? { row, col: editing.col } : null
        })()
      : null
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')

  // What was pressed is gone when an editor opens, and the editor is gone when it
  // closes. Undo/Redo also disable themselves on the final step. Focus would go
  // with them, and a keyboard would start from the page's top.
  const gridContainer = useRef<DomNode | null>(null)
  const gridFocused = useRef(false)
  const editor = useRef<Focusable | null>(null)
  const editorFocused = useRef(false)
  const lastEditing = useRef<{ rowKey: string; row: number; col: number } | null>(null)
  const pendingReorderFocus = useRef<{
    rowKey: string
    col: number
    expiry: TimerHandle
  } | null>(null)
  const reorderRefocusTimer = useRef<TimerHandle | null>(null)
  const activeButton = useRef<Focusable | null>(null)
  const copyButton = useRef<Focusable | null>(null)
  const pasteButton = useRef<Focusable | null>(null)
  const undoButton = useRef<Focusable | null>(null)
  const redoButton = useRef<Focusable | null>(null)
  const focusNext = useRef<'cell' | 'paste' | 'editor' | 'undo' | 'redo' | null>(null)

  const clearReorderFocus = useCallback(() => {
    if (pendingReorderFocus.current) {
      timers.clearTimeout(pendingReorderFocus.current.expiry)
      pendingReorderFocus.current = null
    }
    if (reorderRefocusTimer.current !== null) {
      timers.clearTimeout(reorderRefocusTimer.current)
      reorderRefocusTimer.current = null
    }
  }, [])

  useEffect(() => clearReorderFocus, [clearReorderFocus])

  useFocusEffect(() => {
    lastResolvedRow.current = activeCell.row
    const prevEditing = lastEditing.current
    lastEditing.current =
      activeEditing && editing
        ? { rowKey: editing.rowKey, row: activeEditing.row, col: activeEditing.col }
        : null
    if (!activeEditing) {
      editorFocused.current = false
      clearReorderFocus()
    }
    const target = focusNext.current
    if (target) {
      focusNext.current = null
      clearReorderFocus()
      const next = {
        cell: activeButton,
        paste: pasteButton,
        editor,
        undo: undoButton,
        redo: redoButton,
      }[target]
      next.current?.focus?.()
      return
    }
    // On Android (#3262), moving a keyed row's View during a list reorder
    // detaches its EditText on the UI thread after JS commit, so a direct
    // `.focus()` here is a no-op while React Native's TextInputState still
    // considers the field focused. Arm a short recovery window so the
    // involuntary `onBlur` from that detach restores focus once native focus
    // settles, without stealing focus when the user was outside the editor.
    if (
      !('document' in globalThis) &&
      activeEditing &&
      editing &&
      prevEditing &&
      prevEditing.rowKey === editing.rowKey &&
      prevEditing.col === activeEditing.col &&
      prevEditing.row !== activeEditing.row &&
      editorFocused.current
    ) {
      clearReorderFocus()
      const rowKey = editing.rowKey
      const col = activeEditing.col
      const expiry = timers.setTimeout(() => {
        if (pendingReorderFocus.current?.expiry === expiry) {
          pendingReorderFocus.current = null
        }
      }, 400)
      pendingReorderFocus.current = { rowKey, col, expiry }
      return
    }
    // When keyboard focus was inside the grid and a live row update drops focus
    // to <body> (focused row removed, emptied, or moved in the DOM), restore it
    // deterministically without stealing focus if the user moved elsewhere.
    if (!gridFocused.current || pasteOpen || !('document' in globalThis)) return
    const doc = web.document
    const active = doc?.activeElement
    if (active && gridContainer.current?.contains?.(active)) return
    if (active && active !== doc?.body && active !== doc?.documentElement) {
      gridFocused.current = false
      return
    }
    if (activeEditing) {
      editor.current?.focus?.()
    } else if (currentRows.length > 0) {
      activeButton.current?.focus?.()
    } else {
      gridFocused.current = false
      copyButton.current?.focus?.()
    }
  })

  // On the Web the grid is one stop for Tab, and arrow keys move inside it. React
  // Native tells a View nothing of the keys, and its own arrows need every cell to
  // take focus. Asked after mounting, so a server's page has every cell in reach
  // until then.
  const [roving, setRoving] = useState(false)
  useEffect(() => setRoving('document' in globalThis), [])

  const closeEditor = () => {
    clearReorderFocus()
    focusNext.current = 'cell'
    setEditing(null)
    setError('')
  }

  const closePaste = () => {
    focusNext.current = 'paste'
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
    if (nextHistory.past.length === 0) focusNext.current = 'redo'
    setHistory(nextHistory)
    onRowsChange?.([...nextHistory.present] as Row[])
    setEditing(null)
    setError('')
    setStatus(say('hozo.dataGrid.undone'))
  }

  const handleRedo = () => {
    if (history.future.length === 0) return
    const nextHistory = redoGridHistory({ ...history, present: currentRows })
    if (nextHistory.future.length === 0) focusNext.current = 'undo'
    setHistory(nextHistory)
    onRowsChange?.([...nextHistory.present] as Row[])
    setEditing(null)
    setError('')
    setStatus(say('hozo.dataGrid.redone'))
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
    focusNext.current = 'editor'
    setEditing({ rowKey: resolveRowKey(row, rowIndex, getRowKey), col: colIndex })
    setDraft(formatGridCellValue(row[col.key]))
    setError('')
  }

  const commitEdit = (rowIndex: number, colIndex: number, rawValue: string) => {
    const col = columns[colIndex]
    const row = currentRows[rowIndex]
    if (!col || !row) return
    const parsed = parseGridCellInput(rawValue, col, row, say)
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
    commitRows(nextRows, say('hozo.dataGrid.updated', { row: rowIndex + 1, column: col.header }))
  }

  const toggleBoolean = (rowIndex: number, colIndex: number, nextValue: boolean) => {
    const col = columns[colIndex]
    const row = currentRows[rowIndex]
    if (!col || !row || readOnly || col.editable === false) return
    const parsed = parseGridCellInput(nextValue ? 'true' : 'false', col, row, say)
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
      say(nextValue ? 'hozo.dataGrid.setTrue' : 'hozo.dataGrid.setFalse', {
        row: rowIndex + 1,
        column: col.header,
      }),
    )
  }

  const stepActive = (direction: 'up' | 'down' | 'left' | 'right') => {
    const next = moveGridCell(activeCell, direction, currentRows.length, columns.length)
    setActiveCell(next)
    setEditing(null)
    const col = columns[next.col]
    setStatus(
      say('hozo.dataGrid.moved', { row: next.row + 1, column: col?.header ?? next.col + 1 }),
    )
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const { key, altKey, ctrlKey, metaKey, currentTarget } = event
    if (!roving || altKey) return
    if (activeEditing) {
      // The text editor hears its own. This is for the choices of a select.
      if (key === 'Escape') closeEditor()
      return
    }
    const next = gridCellAtKey(activeCell, key, currentRows.length, columns.length, {
      rtl: web.getComputedStyle(currentTarget).direction === 'rtl',
      ctrl: ctrlKey || metaKey,
    })
    if (!next) return
    // The page would scroll as well.
    event.preventDefault()
    focusNext.current = 'cell'
    setActiveCell(next)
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
    setStatus(say('hozo.dataGrid.copied', { rows: currentRows.length, columns: columns.length }))
  }

  const handleApplyPaste = () => {
    if (readOnly) return
    const {
      rows: next,
      updatedCells,
      errors,
    } = applyTsvPaste(currentRows, columns, activeCell, pasteText, say)
    if (updatedCells > 0) {
      commitRows(
        next,
        say(updatedCells === 1 ? 'hozo.dataGrid.pastedOne' : 'hozo.dataGrid.pasted', {
          count: updatedCells,
          row: activeCell.row + 1,
          column: activeCell.col + 1,
        }),
      )
    }
    // Left open with what was typed when some of it was refused, to be put right.
    if (errors.length > 0) {
      setError(
        say(errors.length === 1 ? 'hozo.dataGrid.refusedOne' : 'hozo.dataGrid.refused', {
          count: errors.length,
          reason: errors[0] ?? '',
        }),
      )
    } else if (updatedCells > 0) {
      closePaste()
    } else {
      setError(say('hozo.dataGrid.nothingToPaste'))
    }
  }

  const label =
    accessibilityLabel ??
    (title ? say('hozo.dataGrid.labelNamed', { title }) : say('hozo.dataGrid.label'))

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={TOOLBAR}>
        <View className={TOOLBAR_LEFT}>
          {title ? <Text className={TOOLBAR_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {say(currentRows.length === 1 ? 'hozo.dataGrid.oneRow' : 'hozo.dataGrid.rows', {
              count: currentRows.length,
            })}
          </HozoBadge>
          <HozoBadge tone="neutral">
            {say('hozo.dataGrid.activeCell', {
              row: activeCell.row + 1,
              column: activeCell.col + 1,
            })}
          </HozoBadge>
        </View>
        <View className={TOOLBAR_ACTIONS}>
          {!readOnly ? (
            <>
              <HozoButton
                ref={(node) => {
                  undoButton.current = node
                }}
                size="sm"
                tone="neutral"
                disabled={history.past.length === 0}
                onPress={handleUndo}
              >
                {say('hozo.dataGrid.undo')}
              </HozoButton>
              <HozoButton
                ref={(node) => {
                  redoButton.current = node
                }}
                size="sm"
                tone="neutral"
                disabled={history.future.length === 0}
                onPress={handleRedo}
              >
                {say('hozo.dataGrid.redo')}
              </HozoButton>
            </>
          ) : null}
          <HozoButton
            ref={(node) => {
              copyButton.current = node
            }}
            size="sm"
            tone="neutral"
            onPress={handleCopyTsv}
          >
            {say('hozo.dataGrid.copy')}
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
                focusNext.current = 'editor'
                setPasteOpen(true)
              }}
            >
              {say('hozo.dataGrid.paste')}
            </HozoButton>
          ) : null}
        </View>
      </View>

      {pasteOpen && !readOnly ? (
        <View className={PASTE_BOX}>
          <Text className={STATUS_TEXT}>
            {say('hozo.dataGrid.pasteHint', {
              row: activeCell.row + 1,
              column: activeCell.col + 1,
            })}
          </Text>
          <HozoInput
            ref={editor as never}
            multiline
            value={pasteText}
            onChangeText={setPasteText}
            onKeyPress={(event) => {
              if (hozoFieldKey(event) !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              closePaste()
            }}
            accessibilityLabel={say('hozo.dataGrid.pasteLabel')}
            placeholder={say('hozo.dataGrid.pastePlaceholder')}
          />
          <View className={PASTE_ACTIONS}>
            <HozoButton size="sm" tone="accent" onPress={handleApplyPaste}>
              {say('hozo.dataGrid.applyPaste')}
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={closePaste}>
              {say('hozo.dataGrid.cancel')}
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
          <View
            className={TOOLBAR_ACTIONS}
            role="group"
            accessibilityLabel={say('hozo.dataGrid.moveGroup')}
          >
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('up')}>
              {say('hozo.dataGrid.up')}
            </HozoButton>
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('down')}>
              {say('hozo.dataGrid.down')}
            </HozoButton>
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('left')}>
              {say('hozo.dataGrid.left')}
            </HozoButton>
            <HozoButton size="sm" tone="quiet" onPress={() => stepActive('right')}>
              {say('hozo.dataGrid.right')}
            </HozoButton>
          </View>
        ) : null}
      </View>

      {currentRows.length === 0 ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.dataGrid.empty')}</Text>
      ) : (
        <ScrollView horizontal>
          <View
            ref={(node) => {
              gridContainer.current = node as DomNode | null
            }}
            className={GRID_BODY}
            role={roving ? 'grid' : 'table'}
            onFocus={() => {
              gridFocused.current = true
            }}
            onBlur={(event) => {
              const related = (event as { relatedTarget?: unknown }).relatedTarget
              if (related && !gridContainer.current?.contains?.(related)) {
                gridFocused.current = false
              }
            }}
            onKeyDown={handleKeyDown as never}
          >
            <View className={HEADER_ROW} role="row">
              <Text className={ROW_INDEX_HEAD} role="columnheader">
                #
              </Text>
              {columns.map((col) => (
                <View key={col.key} className={COL_HEAD} role="columnheader">
                  <Text className={COL_HEAD_TEXT}>{col.header}</Text>
                  <Text className={COL_TYPE_TEXT}>{say(TYPE_NAME[col.type ?? 'text'])}</Text>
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
                      activeEditing !== null &&
                      activeEditing.row === rowIndex &&
                      activeEditing.col === colIndex
                    const value = row[col.key]
                    const colType = col.type ?? 'text'
                    const canEdit = !readOnly && col.editable !== false
                    const text = formatGridCellValue(value)
                    const tabIndex = roving ? (isActive ? 0 : -1) : undefined
                    const place = { row: rowIndex + 1, column: col.header }

                    return (
                      <View
                        key={`${rowKey}-${col.key}`}
                        className={cx(CELL_WRAP, isActive && CELL_ACTIVE)}
                        role={(roving ? 'gridcell' : 'cell') as 'cell'}
                        // What is in an editable cell takes the focus. A cell with
                        // nothing to press takes it itself, or its value is out of reach.
                        ref={(!canEdit && isActive ? activeButton : undefined) as never}
                        tabIndex={canEdit ? undefined : tabIndex}
                        onFocus={() => {
                          if (!isActive) setActiveCell({ row: rowIndex, col: colIndex })
                        }}
                      >
                        {colType === 'boolean' ? (
                          <View className={CHECKBOX_CELL}>
                            <HozoCheckbox
                              ref={(canEdit && isActive ? activeButton : undefined) as never}
                              tabIndex={tabIndex}
                              className={CHECKBOX_CONTROL}
                              checked={Boolean(value)}
                              disabled={!canEdit}
                              accessibilityLabel={say('hozo.dataGrid.cell', {
                                row: rowIndex + 1,
                                column: col.header,
                              })}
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
                                  (text === option ||
                                  (optionIndex === 0 && !col.options?.includes(text))
                                    ? editor
                                    : undefined) as never
                                }
                                aria-pressed={text === option}
                                key={option}
                                size="sm"
                                tone={text === option ? 'accent' : 'neutral'}
                                onPress={() => commitEdit(rowIndex, colIndex, option)}
                              >
                                {option}
                              </HozoButton>
                            ))}
                            {col.optional ? (
                              <HozoButton
                                size="sm"
                                tone={text === '' ? 'accent' : 'neutral'}
                                aria-pressed={text === ''}
                                onPress={() => commitEdit(rowIndex, colIndex, '')}
                              >
                                {say('hozo.dataGrid.none')}
                              </HozoButton>
                            ) : null}
                            <HozoButton size="sm" tone="quiet" onPress={closeEditor}>
                              {say('hozo.dataGrid.cancel')}
                            </HozoButton>
                          </View>
                        ) : isEditing ? (
                          <View className={EDITOR_ROW}>
                            <HozoInput
                              ref={editor as never}
                              className={EDITOR_INPUT}
                              value={draft}
                              onChangeText={setDraft}
                              onFocus={() => {
                                editorFocused.current = true
                              }}
                              onBlur={() => {
                                const pending = pendingReorderFocus.current
                                if (
                                  pending &&
                                  pending.rowKey === rowKey &&
                                  pending.col === colIndex
                                ) {
                                  clearReorderFocus()
                                  reorderRefocusTimer.current = timers.setTimeout(() => {
                                    reorderRefocusTimer.current = null
                                    if (
                                      lastEditing.current?.rowKey === rowKey &&
                                      lastEditing.current?.col === colIndex
                                    ) {
                                      editor.current?.focus?.()
                                    }
                                  }, 0)
                                  return
                                }
                                editorFocused.current = false
                              }}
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
                              accessibilityLabel={say('hozo.dataGrid.editCell', {
                                row: rowIndex + 1,
                                column: col.header,
                              })}
                            />
                            <HozoButton
                              size="sm"
                              tone="accent"
                              onPress={() => commitEdit(rowIndex, colIndex, draft)}
                            >
                              {say('hozo.dataGrid.save')}
                            </HozoButton>
                            <HozoButton size="sm" tone="quiet" onPress={closeEditor}>
                              {say('hozo.dataGrid.cancel')}
                            </HozoButton>
                          </View>
                        ) : canEdit ? (
                          <Pressable
                            ref={(isActive ? activeButton : undefined) as never}
                            tabIndex={tabIndex}
                            className={CELL_BTN}
                            accessibilityRole="button"
                            accessibilityLabel={
                              text === ''
                                ? say('hozo.dataGrid.emptyCell', place)
                                : say('hozo.dataGrid.cellValue', { ...place, value: text })
                            }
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
                              {text}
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
                              {text}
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
