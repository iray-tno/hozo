/**
 * `Table`'s look for hundreds of rows, over `@hozo/patterns`' `WindowedTable`
 * (#3024).
 *
 * It takes data and columns rather than rows as children: on React Native only
 * the rows near the screen are mounted, and rows written as children would all
 * have been made first. The Web draws every row, so the browser's own search
 * still finds one.
 *
 * Widths and the row height are declared, because a row that is not mounted
 * cannot be measured. Words longer than their column are cut.
 *
 * Sorting and choosing are `Table`'s, with the same button and the same box.
 * The rows are the application's, and it puts them in order.
 */

import { cx, View } from '@hozo/core'
import {
  Checkbox,
  nextTableSort,
  type RowSelection,
  SortButton,
  type TableSort,
  WindowedTable,
  type WindowedTableColumn,
} from '@hozo/patterns'
import type { ReactNode } from 'react'
import {
  type HozoTableAlign,
  selectBox,
  sortButton,
  sortCenter,
  sortEnd,
  sortIndicator,
} from './table.tsx'
import { checkboxIndicator } from './toggle.tsx'

export interface HozoWindowedTableColumn<Row, Column extends string = string> {
  /** Which column this is, as `sort.column` names it. */
  key: Column
  /** The column's name. */
  header: string
  /** In logical pixels, with the cell's 12 on each side. */
  width: number
  /** The cell's words, and what a reader says for it. */
  getText: (row: Row) => string
  /** Draws the cell in place of its words. Not for a control. */
  renderCell?: (text: string, row: Row) => ReactNode
  /** Where the text sits: `end` for amounts. */
  align?: HozoTableAlign
  /** Makes the header a button that asks for this column's order. */
  sortable?: boolean
}

export interface HozoWindowedTableSelection<Row> extends Pick<RowSelection<string>, 'all' | 'row'> {
  /** What a reader calls the box in the header: "Select all orders". */
  label: string
  /** What a reader calls the box in a row: the row's own name. */
  getRowLabel: (row: Row) => string
}

export interface HozoWindowedTableProps<Row, Column extends string = string> {
  data: readonly Row[]
  /** Unique, and the same for a row wherever it moves. */
  getRowKey: (row: Row) => string
  columns: readonly HozoWindowedTableColumn<Row, Column>[]
  /** In logical pixels, 40 when not given. Raise it for a larger font. */
  rowHeight?: number
  /** The most height the table takes, header included. The rest scrolls. */
  maxHeight: number
  /** The table's name. */
  accessibilityLabel: string
  /** How the rows are sorted now, or `null` when no header explains their order. */
  sort?: TableSort<Column> | null
  /** A press on a `sortable` header. */
  onSortChange?: (sort: TableSort<Column>) => void
  /** From `useRowSelection`, with each row's `getRowKey` as its value. Adds a column of boxes. */
  selection?: HozoWindowedTableSelection<Row>
}

// The rule is the box's rather than the row's: a row's height is declared, and
// a line on the row would be added to it on the Web.
const cell =
  'flex flex-col justify-center border-b border-hozo-border px-3 text-sm text-hozo-text-body'
const head =
  'flex flex-col justify-center border-b border-hozo-border bg-hozo-surface-sunken px-3 text-sm font-semibold text-hozo-text'
const control =
  'flex h-full w-full flex-col items-center justify-center border-b border-hozo-border'

function edge(align: HozoTableAlign = 'start') {
  return align === 'end' ? 'text-end' : align === 'center' ? 'text-center' : 'text-start'
}

function StyledWindowedTable<Row, Column extends string = string>({
  columns,
  rowHeight = 40,
  sort = null,
  onSortChange,
  selection,
  ...rest
}: HozoWindowedTableProps<Row, Column>) {
  const drawn: WindowedTableColumn<Row>[] = columns.map(
    ({ key, header, width, getText, renderCell, align, sortable }) => {
      const direction = sort?.column === key ? sort.direction : undefined
      return {
        key,
        header,
        width,
        getText,
        renderCell,
        sort: direction,
        headerClassName: cx(head, edge(align)),
        cellClassName: cx(cell, edge(align)),
        renderHeader: sortable
          ? (label) => (
              <View className={cx(control, 'bg-hozo-surface-sunken')}>
                <SortButton
                  direction={direction}
                  onPress={() => onSortChange?.(nextTableSort(sort, key))}
                  className={cx(
                    sortButton,
                    'h-full',
                    align === 'end' ? sortEnd : align === 'center' ? sortCenter : undefined,
                  )}
                  indicator={sortIndicator}
                >
                  {label}
                </SortButton>
              </View>
            )
          : undefined,
      }
    },
  )
  if (selection)
    drawn.unshift({
      key: 'hozo-select',
      header: selection.label,
      width: 40,
      getText: selection.getRowLabel,
      renderHeader: (label) => (
        <View className={cx(control, 'bg-hozo-surface-sunken')}>
          <Checkbox
            {...selection.all}
            accessibilityLabel={label}
            className={selectBox}
            indicator={checkboxIndicator}
          />
        </View>
      ),
      renderControl: (label, row) => (
        <View className={control}>
          <Checkbox
            {...selection.row(rest.getRowKey(row))}
            accessibilityLabel={label}
            className={selectBox}
            indicator={checkboxIndicator}
          />
        </View>
      ),
    })
  return <WindowedTable {...rest} columns={drawn} rowHeight={rowHeight} />
}

export { StyledWindowedTable as HozoWindowedTable, StyledWindowedTable as WindowedTable }
