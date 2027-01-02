/**
 * The cross of a remove button, drawn.
 *
 * The character `×` sits where its font puts it: in Roboto 0.9px below the
 * middle of its line, while the capitals beside it are above. No padding fixes
 * that for every font. Two lines cross in the middle of their box.
 *
 * Borders, because a contrast theme drops a fill. The colour is the button's
 * text colour on the Web; React Native hands none down, so it is named there.
 */

import { View } from '@hozo/core'

const DOWN =
  'absolute inset-x-0 top-1/2 -translate-y-1/2 rotate-45 border-t-[1.5px] web:border-current native:border-hozo-text-muted'
const UP =
  'absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-45 border-t-[1.5px] web:border-current native:border-hozo-text-muted'
const DOWN_OFF =
  'absolute inset-x-0 top-1/2 -translate-y-1/2 rotate-45 border-t-[1.5px] web:border-current native:border-hozo-text-subtle'
const UP_OFF =
  'absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-45 border-t-[1.5px] web:border-current native:border-hozo-text-subtle'

// Two elements rather than a class picked by a ternary: see `button.tsx`.
export function Cross({ disabled = false }: { disabled?: boolean }) {
  if (disabled) {
    return (
      <View className="relative size-3">
        <View className={DOWN_OFF} />
        <View className={UP_OFF} />
      </View>
    )
  }
  return (
    <View className="relative size-3">
      <View className={DOWN} />
      <View className={UP} />
    </View>
  )
}
