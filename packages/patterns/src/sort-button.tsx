/**
 * The button in a table's header that sorts by its column (#3004).
 *
 * On the Web the direction is the header cell's to say, with `aria-sort`, so
 * the button's name is only the column's. React Native has no `aria-sort`;
 * there the direction is part of the name.
 *
 * The button sorts nothing. It reports the press, and the application puts its
 * own rows in order.
 */

import { controlIndicator } from './control-indicator.tsx'
import type { HozoControlIndicatorClasses } from './control-indicator-classes.ts'
import type { HozoSortDirection } from './table-sort.ts'

export interface HozoSortButtonProps {
  /** The column's name. Words only: they are the button's name as well. */
  children: string
  /** How the table is sorted by this column, or nothing when it is not. */
  direction?: HozoSortDirection
  onPress: () => void
  className?: string
  /** The arrow, drawn after the words and hidden from a reader. */
  indicator?: (state: { direction?: HozoSortDirection }) => HozoControlIndicatorClasses
}

export function HozoSortButton({
  children,
  direction,
  onPress,
  className,
  indicator,
}: HozoSortButtonProps) {
  return (
    <button type="button" className={className} onClick={() => onPress()}>
      {children}
      {controlIndicator(indicator?.({ direction }))}
    </button>
  )
}

export { HozoSortButton as SortButton, type HozoSortButtonProps as SortButtonProps }
