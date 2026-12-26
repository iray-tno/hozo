import { hozoRowPress, hozoScrollable } from '@hozo/engine'
import { type HozoDataProps, hozoDataProps } from '@hozo/primitives'
import { hozoViewDomProps } from '@hozo/primitives/generated/view-dom-props'
import type { CSSProperties, MouseEvent, ReactNode, Ref } from 'react'

/**
 * A data table on the Web: the table elements themselves, which already lay
 * out their columns from every cell and give a reader row and column
 * navigation. These are what a file the compiler did not read renders;
 * compiled, the same names lower to the elements directly, except a `Table`
 * that is or may be `scrollable`: that one is this `HozoTable`.
 *
 * The `Hozo…` names are the ones compiled Native output imports. They exist
 * here too so a module that names them type-checks on both platforms.
 */

interface PartProps {
  children?: ReactNode
  className?: string
  style?: CSSProperties
  testID?: string
}

export interface HozoTableProps extends PartProps {
  /**
   * Scroll sideways, in a box of its own, when the table does not fit. Without
   * it a wide table runs past its container. A keyboard reaches the box while
   * there is something to scroll.
   */
  scrollable?: boolean
  accessibilityLabel?: string
  accessibilityLanguage?: string
}

export function HozoTable({ scrollable, children, ...props }: HozoTableProps) {
  // The translation a compiled `<table>`'s spread goes through, so what else
  // a wrapper hands on reaches the element the same way.
  const table = <table {...hozoViewDomProps(props)}>{children}</table>
  if (!scrollable) return table
  return (
    <div style={SCROLLER} {...hozoScrollable()}>
      {table}
    </div>
  )
}

const SCROLLER: CSSProperties = { maxWidth: '100%', minWidth: 0, overflowX: 'auto' }

export type HozoTableCaptionProps = PartProps

export function HozoTableCaption({ children, className, style }: HozoTableCaptionProps) {
  return (
    <caption className={className} style={style}>
      {children}
    </caption>
  )
}

export interface HozoTableSectionProps extends PartProps {
  section?: 'header' | 'body' | 'footer'
}

export function HozoTableSection({
  section = 'body',
  children,
  className,
  style,
}: HozoTableSectionProps) {
  const Tag = section === 'header' ? 'thead' : section === 'footer' ? 'tfoot' : 'tbody'
  return (
    <Tag className={className} style={style}>
      {children}
    </Tag>
  )
}

export interface HozoTableRowProps extends PartProps, HozoDataProps {
  /** The row element: for a sortable row's `setNodeRef`, or scrolling it into view. */
  ref?: Ref<HTMLTableRowElement>
  /**
   * A press anywhere in the row that no control inside it took, as
   * `ListItem`'s: a pointer and touch convenience beside the row's own
   * controls, which stay the keyboard and screen reader path. The row stays
   * a row and is not a tab stop (#2681).
   *
   * On Web, `onPress` becomes the element's `onClick`. An element given
   * both, named or in one spread, keeps `onClick` and does not use
   * `onPress`, with a warning (#2687).
   */
  onPress?: (event: MouseEvent<HTMLTableRowElement>) => void
}

export function HozoTableRow({
  children,
  className,
  style,
  testID,
  ref,
  onPress,
  ...props
}: HozoTableRowProps) {
  return (
    <tr
      ref={ref}
      className={className}
      style={style}
      onClick={hozoRowPress(onPress)}
      data-testid={testID}
      {...hozoDataProps(props)}
    >
      {children}
    </tr>
  )
}

export interface HozoTableCellProps extends PartProps, HozoDataProps {
  /** The cell element, for focusing or measuring it. */
  ref?: Ref<HTMLTableCellElement>
  head?: boolean
  scope?: 'col' | 'row'
  colSpan?: number
  accessibilityLabel?: string
  accessibilityLanguage?: string
  /** On the header of the column the rows are sorted by, and only there. */
  'aria-sort'?: 'ascending' | 'descending' | 'none' | 'other'
}

export function HozoTableCell({
  head,
  scope,
  colSpan,
  accessibilityLabel,
  accessibilityLanguage,
  children,
  className,
  style,
  testID,
  ref,
  'aria-sort': sort,
  ...props
}: HozoTableCellProps) {
  return head ? (
    <th
      ref={ref}
      scope={scope ?? 'col'}
      aria-sort={sort}
      colSpan={colSpan}
      aria-label={accessibilityLabel}
      lang={accessibilityLanguage}
      className={className}
      style={style}
      data-testid={testID}
      {...hozoDataProps(props)}
    >
      {children}
    </th>
  ) : (
    <td
      ref={ref}
      colSpan={colSpan}
      aria-label={accessibilityLabel}
      lang={accessibilityLanguage}
      className={className}
      style={style}
      data-testid={testID}
      {...hozoDataProps(props)}
    >
      {children}
    </td>
  )
}

export function TableHeader(props: Omit<HozoTableSectionProps, 'section'>) {
  return <HozoTableSection {...props} section="header" />
}
export function TableBody(props: Omit<HozoTableSectionProps, 'section'>) {
  return <HozoTableSection {...props} section="body" />
}
export function TableFooter(props: Omit<HozoTableSectionProps, 'section'>) {
  return <HozoTableSection {...props} section="footer" />
}
export function TableHead(props: Omit<HozoTableCellProps, 'head'>) {
  return <HozoTableCell {...props} head />
}

export {
  HozoTable as Table,
  HozoTableCaption as TableCaption,
  type HozoTableCaptionProps as TableCaptionProps,
  HozoTableCell as TableCell,
  type HozoTableCellProps as TableCellProps,
  type HozoTableProps as TableProps,
  HozoTableRow as TableRow,
  type HozoTableRowProps as TableRowProps,
  type HozoTableSectionProps as TableSectionProps,
}
