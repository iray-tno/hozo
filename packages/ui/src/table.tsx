/**
 * A small table with a look, over `@hozo/semantics`' table (#2657).
 *
 * The semantics are the primitives': a `<table>` with its caption, header
 * cells scoped to their column, and rows on the Web; on React Native, which
 * has no table, runtime components that count rows and columns and size the
 * columns from their cells, so a reader still hears "row 2, column 3". This
 * file is a class list for each part and nothing else.
 *
 * It is for a table that fits on a screen -- an order, a comparison, a
 * settings summary. One that may be too wide takes `scrollable`. A long list of
 * rows wants `WindowedTable`, which mounts only the rows in view.
 *
 * ## What is not here
 *
 * No striped rows: a stripe is an `:nth-child` selector, which React Native
 * does not have, and a stripe drawn on one platform only is a look the two do
 * not share. Rows are divided by a rule instead. No resizing, reordering or
 * pinning of columns either, and no editing.
 *
 * ## Sorting and choosing rows
 *
 * `TableSortHead` is a header that is a button, and `TableSelectHead` and
 * `TableSelectCell` are cells that hold a checkbox. They are cells of their
 * own, so a table that uses none of them is what it was. The behaviour is
 * `@hozo/patterns`' (#3004): which column comes next, and which rows are
 * chosen. The rows are the application's, and it puts them in order.
 *
 * A chosen row has no `aria-selected`: that is for a row of a `grid`, and
 * this is a `table`. Its checkbox says it.
 *
 * ## Numbers line up at the end
 *
 * `align="end"` on a cell or a header puts its text at the end of the line --
 * the right in a left-to-right page -- which is where a column of amounts
 * reads. It is a prop rather than a class so the header and its cells can be
 * given the same word.
 */

import {
  cx,
  Table,
  TableBody,
  TableCaption,
  type TableCaptionProps,
  TableCell,
  type TableCellProps,
  TableFooter,
  TableHead,
  TableHeader,
  type TableProps,
  TableRow,
  type TableRowProps,
  type TableSectionProps,
} from '@hozo/core'
import {
  Checkbox,
  type CheckedState,
  nextTableSort,
  SortButton,
  type SortDirection,
  type TableSort,
} from '@hozo/patterns'
import { checkboxIndicator } from './toggle.tsx'

export type HozoTableAlign = 'start' | 'center' | 'end'

export type HozoTableProps = TableProps
export type HozoTableCaptionProps = TableCaptionProps
export type HozoTableSectionProps = Omit<TableSectionProps, 'section'>
export type HozoTableRowProps = TableRowProps
export interface HozoTableCellProps extends Omit<TableCellProps, 'head'> {
  /** Where the text sits: `end` for amounts. */
  align?: HozoTableAlign
}

export interface HozoTableSortHeadProps<Column extends string>
  extends Omit<HozoTableCellProps, 'children' | 'aria-sort' | 'accessibilityLabel'> {
  /** The column's name. Words only: they are the button's name as well. */
  children: string
  /** Which column this is, as `sort.column` names it. */
  column: Column
  /** How the rows are sorted now, or `null` when no header explains their order. */
  sort: TableSort<Column> | null
  /** A press: this column ascending, or the other way when it already is. */
  onSortChange: (sort: TableSort<Column>) => void
}

export interface HozoTableSelectProps
  extends Omit<HozoTableCellProps, 'children' | 'align' | 'colSpan' | 'accessibilityLabel'> {
  /** What a reader calls the checkbox: the row's own name, or "Select all orders". */
  label: string
  checked: CheckedState
  disabled?: boolean
  onCheckedChange: () => void
}

// No `border-collapse`: it is Web-only, and Tailwind's preflight already
// collapses a table's borders, which is what lets a row's rule draw as one
// line there. A Native row is a View, which draws its own border either way.
const table = 'w-full text-sm text-hozo-text-body'
const caption = 'pb-2 text-start text-sm font-semibold text-hozo-text'
const header = 'bg-hozo-surface-sunken'
const row = 'border-b border-hozo-border'
const head = 'px-3 py-2 font-semibold text-hozo-text'
const cell = 'px-3 py-2'
// The button fills its cell, so the padding is the button's.
const sortHead = 'p-0 font-semibold text-hozo-text'
export const sortButton =
  'flex w-full flex-row items-center gap-1 border-0 bg-transparent px-3 py-2 text-sm font-semibold text-hozo-text cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-hozo-focus'
// Reversed at the end of the line, so the words stay above the cells' edge and
// the arrow is on their inner side.
export const sortEnd = 'flex-row-reverse'
export const sortCenter = 'justify-center'
const selectCell = 'w-8 p-0'
// `checkboxIndicator` puts its 16px box 8px in and 12px down, the middle of this.
export const selectBox =
  'relative block h-10 w-8 border-0 bg-transparent p-0 rounded-hozo-control cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-hozo-focus disabled:hover:bg-transparent disabled:cursor-not-allowed'

// An arrow is two sides of a turned square, and all four say "either way". The
// square is there in each state, so a column does not change width.
export function sortIndicator({ direction }: { direction?: SortDirection }) {
  return {
    className: 'flex size-4 items-center justify-center',
    markClassName:
      direction === 'ascending'
        ? 'size-2 rotate-45 border-l-2 border-t-2 border-hozo-text'
        : direction === 'descending'
          ? 'size-2 rotate-45 border-b-2 border-r-2 border-hozo-text'
          : 'size-2 rotate-45 border border-hozo-text-subtle',
  }
}

// Each local name differs from the primitive it wraps: compiled output
// imports a runtime component under the primitive's own name (#670).
function StyledTable({ className, ...rest }: HozoTableProps) {
  return <Table {...rest} className={cx(table, className)} />
}

function StyledTableCaption({ className, ...rest }: HozoTableCaptionProps) {
  return <TableCaption {...rest} className={cx(caption, className)} />
}

function StyledTableHeader({ className, ...rest }: HozoTableSectionProps) {
  return <TableHeader {...rest} className={cx(header, className)} />
}

function StyledTableBody({ className, ...rest }: HozoTableSectionProps) {
  return <TableBody {...rest} className={className} />
}

function StyledTableFooter({ className, ...rest }: HozoTableSectionProps) {
  return <TableFooter {...rest} className={cx('font-semibold', className)} />
}

function StyledTableRow({ className, ...rest }: HozoTableRowProps) {
  return <TableRow {...rest} className={cx(row, className)} />
}

function StyledTableHead({ align = 'start', className, ...rest }: HozoTableCellProps) {
  return (
    <TableHead
      {...rest}
      className={cx(
        head,
        align === 'end' ? 'text-end' : align === 'center' ? 'text-center' : 'text-start',
        className,
      )}
    />
  )
}

function StyledTableCell({ align = 'start', className, ...rest }: HozoTableCellProps) {
  return (
    <TableCell
      {...rest}
      className={cx(
        cell,
        align === 'end' ? 'text-end' : align === 'center' ? 'text-center' : 'text-start',
        className,
      )}
    />
  )
}

function StyledTableSortHead<Column extends string>({
  column,
  sort,
  onSortChange,
  align = 'start',
  className,
  children,
  ...rest
}: HozoTableSortHeadProps<Column>) {
  const direction = sort?.column === column ? sort.direction : undefined
  return (
    <TableHead {...rest} aria-sort={direction} className={cx(sortHead, className)}>
      <SortButton
        direction={direction}
        onPress={() => onSortChange(nextTableSort(sort, column))}
        className={cx(
          sortButton,
          align === 'end' ? sortEnd : align === 'center' ? sortCenter : undefined,
        )}
        indicator={sortIndicator}
      >
        {children}
      </SortButton>
    </TableHead>
  )
}

function StyledTableSelectHead({
  label,
  checked,
  disabled,
  onCheckedChange,
  className,
  ...rest
}: HozoTableSelectProps) {
  return (
    <TableHead {...rest} className={cx(selectCell, className)}>
      <Checkbox
        accessibilityLabel={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className={selectBox}
        indicator={checkboxIndicator}
      />
    </TableHead>
  )
}

function StyledTableSelectCell({
  label,
  checked,
  disabled,
  onCheckedChange,
  className,
  ...rest
}: HozoTableSelectProps) {
  return (
    <TableCell {...rest} className={cx(selectCell, className)}>
      <Checkbox
        accessibilityLabel={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className={selectBox}
        indicator={checkboxIndicator}
      />
    </TableCell>
  )
}

// Which part each one is, for the React Native table: it counts its rows and
// columns before they render, and could not tell what these are otherwise.
StyledTableHeader.hozoTablePart = 'section' as const
StyledTableBody.hozoTablePart = 'section' as const
StyledTableFooter.hozoTablePart = 'section' as const
StyledTableRow.hozoTablePart = 'row' as const
StyledTableHead.hozoTablePart = 'head' as const
StyledTableCell.hozoTablePart = 'cell' as const
StyledTableSortHead.hozoTablePart = 'head' as const
StyledTableSelectHead.hozoTablePart = 'head' as const
StyledTableSelectCell.hozoTablePart = 'cell' as const

export {
  StyledTable as HozoTable,
  StyledTable as Table,
  StyledTableBody as HozoTableBody,
  StyledTableBody as TableBody,
  StyledTableCaption as HozoTableCaption,
  StyledTableCaption as TableCaption,
  StyledTableCell as HozoTableCell,
  StyledTableCell as TableCell,
  StyledTableFooter as HozoTableFooter,
  StyledTableFooter as TableFooter,
  StyledTableHead as HozoTableHead,
  StyledTableHead as TableHead,
  StyledTableHeader as HozoTableHeader,
  StyledTableHeader as TableHeader,
  StyledTableRow as HozoTableRow,
  StyledTableRow as TableRow,
  StyledTableSelectCell as HozoTableSelectCell,
  StyledTableSelectCell as TableSelectCell,
  StyledTableSelectHead as HozoTableSelectHead,
  StyledTableSelectHead as TableSelectHead,
  StyledTableSortHead as HozoTableSortHead,
  StyledTableSortHead as TableSortHead,
}
