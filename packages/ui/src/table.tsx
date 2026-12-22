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
 * settings summary. One that may be too wide takes `scrollable`. A long list of rows wants `WindowedTable`, which mounts
 * only the rows in view.
 *
 * ## What is not here
 *
 * No striped rows: a stripe is an `:nth-child` selector, which React Native
 * does not have, and a stripe drawn on one platform only is a look the two do
 * not share. Rows are divided by a rule instead. No sorting either: a
 * sortable header is a button with `aria-sort`, a behaviour rather than a
 * look, and it belongs in a pattern.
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

export type HozoTableAlign = 'start' | 'center' | 'end'

export type HozoTableProps = TableProps
export type HozoTableCaptionProps = TableCaptionProps
export type HozoTableSectionProps = Omit<TableSectionProps, 'section'>
export type HozoTableRowProps = TableRowProps
export interface HozoTableCellProps extends Omit<TableCellProps, 'head'> {
  /** Where the text sits: `end` for amounts. */
  align?: HozoTableAlign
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

function StyledTableBody(props: HozoTableSectionProps) {
  return <TableBody {...props} />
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

// Which part each one is, for the React Native table: it counts its rows and
// columns before they render, and could not tell what these are otherwise.
StyledTableHeader.hozoTablePart = 'section' as const
StyledTableBody.hozoTablePart = 'section' as const
StyledTableFooter.hozoTablePart = 'section' as const
StyledTableRow.hozoTablePart = 'row' as const
StyledTableHead.hozoTablePart = 'head' as const
StyledTableCell.hozoTablePart = 'cell' as const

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
}
