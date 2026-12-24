/** The sorting button on React Native: `sort-button.tsx` says what it is. */

import { useHozoMessage } from '@hozo/behaviors'
import { hozoClasses } from '@hozo/engine/project'
import { Text } from 'react-native'
import { controlIndicator } from './control-indicator.native.tsx'
import type { HozoControlIndicatorClasses } from './control-indicator-classes.ts'
import { type InteractionState, Pressable } from './pressable.native.tsx'
import type { HozoSortDirection } from './table-sort.ts'
import { splitTextStyle } from './text-style.native.ts'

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

const facts = (interaction: InteractionState) => ({
  ...interaction,
  disabled: false,
  enabled: true,
  readOnly: true,
  'aria-disabled': false,
  'aria-selected': false,
  'aria-checked': false,
})

export function HozoSortButton({
  children,
  direction,
  onPress,
  className,
  indicator,
}: HozoSortButtonProps) {
  const message = useHozoMessage()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        direction === undefined
          ? children
          : message(
              direction === 'ascending'
                ? 'hozo.sortButton.ascending'
                : 'hozo.sortButton.descending',
              { label: children },
            )
      }
      style={(interaction) => splitTextStyle(hozoClasses(className, facts(interaction)))[0]}
      onPress={() => onPress()}
    >
      {(interaction) => (
        <>
          <Text style={splitTextStyle(hozoClasses(className, facts(interaction)))[1]}>
            {children}
          </Text>
          {controlIndicator(indicator?.({ direction }), facts(interaction))}
        </>
      )}
    </Pressable>
  )
}

export { HozoSortButton as SortButton, type HozoSortButtonProps as SortButtonProps }
