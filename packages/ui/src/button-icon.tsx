/**
 * The icon of a `Button` or an `IconButton`: how large it is, where it stands,
 * and that readers do not hear it. The button has a name already.
 *
 * `icon` is an element rather than an icon's data. Drawing the data here would
 * import `@hozo/svg`, and with it `react-native-svg`, into every application
 * that has a button: Metro does not tree-shake.
 *
 * ## Why the spacing is here, as negative margins
 *
 * An icon has blank space inside its box and text has none, so with the same
 * padding on both sides the icon's side looks wider. The button keeps the
 * padding it has for text, and the icon takes some of it back. A caller's
 * `px-*` on the button therefore still moves both sides.
 *
 * In a pill the icon is in the centre of the round end, and the text starts
 * where that end's circle stops: 12 + 20 + 12 is the 44px height, and 8 + 20 + 8 is 36. Text that
 * starts sooner is inside the circle, and the icon no longer looks centred.
 */

import { View } from '@hozo/core'
import { cloneElement, isValidElement, type ReactNode } from 'react'
import type { HozoButtonSize } from './button.tsx'

// The icon is a little smaller than its box, which keeps lengths on the 4px
// grid of `grid.test.ts`.
const ROW = 'flex flex-row size-5 shrink-0 items-center justify-center -mx-1'
const PILL_MD_START = 'flex flex-row size-5 shrink-0 items-center justify-center -ms-3 me-1'
const PILL_MD_END = 'flex flex-row size-5 shrink-0 items-center justify-center -me-3 ms-1'
const PILL_SM_START = 'flex flex-row size-5 shrink-0 items-center justify-center -ms-3'
const PILL_SM_END = 'flex flex-row size-5 shrink-0 items-center justify-center -me-3'
const TOP = 'flex flex-row size-6 shrink-0 items-center justify-center'
const BARE = 'flex flex-row shrink-0 items-center justify-center'

/** `icon` at `size`, unless it has a size of its own or cannot take one. */
function sized(icon: ReactNode, size: number): ReactNode {
  return isValidElement<{ size?: number | string }>(icon) &&
    typeof icon.type !== 'string' &&
    icon.props.size === undefined
    ? cloneElement(icon, { size })
    : icon
}

export function ButtonIcon({
  icon,
  size,
  at,
  pill = false,
}: {
  icon: ReactNode
  size: HozoButtonSize
  /** `alone` is an `IconButton`'s. */
  at: 'start' | 'end' | 'top' | 'alone'
  pill?: boolean
}) {
  const small = size === 'sm'
  const smallEnd = small && at === 'end'
  if (at === 'top' || at === 'alone') {
    return (
      <View aria-hidden className={at === 'top' && !small ? TOP : BARE}>
        {sized(icon, small ? 18 : at === 'top' ? 22 : 20)}
      </View>
    )
  }
  return (
    <View
      aria-hidden
      className={
        !pill
          ? ROW
          : smallEnd
            ? PILL_SM_END
            : small
              ? PILL_SM_START
              : at === 'end'
                ? PILL_MD_END
                : PILL_MD_START
      }
    >
      {sized(icon, small ? 16 : pill ? 20 : 18)}
    </View>
  )
}
