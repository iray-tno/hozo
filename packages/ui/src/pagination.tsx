/**
 * Pagination with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is the pattern's: which pages show, the current one marked,
 * the ends disabled in place, links when the pages have addresses. This file
 * draws square controls on the 4px grid and fills the current one.
 *
 * The current page and the disabled ends are styled by the pattern's state
 * class lists rather than by `aria-[current=page]:` and `disabled:`, which
 * would draw nothing on React Native, where there are no selectors.
 */

import { cx, Pagination, type PaginationProps } from '@hozo/core'
import { BackMark, ForwardMark } from './marks.tsx'

export type HozoPaginationProps = PaginationProps

const row = 'flex flex-wrap items-center gap-1 text-sm text-hozo-text-body'
const item =
  'inline-flex min-w-9 h-9 px-2 items-center justify-center rounded-hozo-control cursor-pointer hover:bg-hozo-surface-hover disabled:hover:bg-transparent aria-disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
// `item`'s fill under the pointer would win over the resting one, so both are
// written, and with a hover goes the ring, as in `carousel.tsx`. In a contrast
// theme, the colours `listbox.tsx` gives what is chosen.
const current =
  'bg-hozo-accent text-hozo-on-accent font-medium hover:bg-hozo-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:forced-color-adjust-none web:forced-colors:bg-[Highlight] web:forced-colors:text-[HighlightText] web:forced-colors:hover:bg-[Highlight] web:forced-colors:focus-visible:outline-[Highlight]'
const disabled = 'text-hozo-text-subtle cursor-not-allowed'
const ellipsis = 'px-1 text-hozo-text-subtle'

// Not named `HozoPagination` here: compiled output imports a runtime
// component under that name for the `<Pagination>` below (#670).
function StyledPagination({
  className,
  itemClassName,
  currentItemClassName,
  disabledItemClassName,
  ellipsisClassName,
  previousIcon = <BackMark />,
  nextIcon = <ForwardMark />,
  ...rest
}: HozoPaginationProps) {
  return (
    <Pagination
      {...rest}
      previousIcon={previousIcon}
      nextIcon={nextIcon}
      // `cx`, which the compiler reads through, rather than a template: a
      // template assembles its value at run time, so the item list was
      // reported as unresolved in every build (#2509).
      className={cx(row, className)}
      itemClassName={cx(item, itemClassName)}
      currentItemClassName={cx(current, currentItemClassName)}
      disabledItemClassName={cx(disabled, disabledItemClassName)}
      ellipsisClassName={cx(ellipsis, ellipsisClassName)}
    />
  )
}

export {
  type HozoPaginationProps as PaginationProps,
  StyledPagination as HozoPagination,
  StyledPagination as Pagination,
}
