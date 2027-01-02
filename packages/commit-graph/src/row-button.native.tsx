// The Native half of a row that can be selected. React Native has no
// `aria-pressed`, so a row without details is `selected`.

import { Pressable } from 'react-native'
import type { RowButtonProps } from './commit-graph.tsx'

export function RowButton({
  label,
  selected,
  expands,
  background,
  padding,
  onPress,
  children,
}: RowButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={expands ? { expanded: selected } : { selected }}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'stretch',
        backgroundColor: background,
        paddingHorizontal: padding,
      }}
    >
      {children}
    </Pressable>
  )
}
