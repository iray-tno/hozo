/**
 * The marks this package's own components draw: a cross, arrows, a magnifier.
 *
 * As characters they sit where their font puts them, and `×`, `‹` and `−` are
 * drawn up to 1.4px below the middle of the button in Chrome's default font. A
 * drawn one is in the middle, in every font, and is as heavy as the next.
 *
 * The paths are `lucide`'s (ISC), so they match the icons an application passes
 * to `Button`. Only these are copied: the set is not a dependency.
 *
 * The colour is the text's around it, on both platforms.
 */

import { View } from '@hozo/core'
import type { IconNode } from '@hozo/svg'
import { Icon } from '@hozo/svg'

export const CLOSE: IconNode = [
  ['path', { d: 'M18 6 6 18' }],
  ['path', { d: 'm6 6 12 12' }],
]
export const PLUS: IconNode = [
  ['path', { d: 'M5 12h14' }],
  ['path', { d: 'M12 5v14' }],
]
export const MINUS: IconNode = [['path', { d: 'M5 12h14' }]]
export const SEARCH: IconNode = [
  ['path', { d: 'm21 21-4.34-4.34' }],
  ['circle', { cx: 11, cy: 11, r: 8 }],
]
export const CALENDAR_ICON: IconNode = [
  ['path', { d: 'M8 2v4' }],
  ['path', { d: 'M16 2v4' }],
  ['rect', { width: 18, height: 18, x: 3, y: 4, rx: 2 }],
  ['path', { d: 'M3 10h18' }],
]
export const EYE: IconNode = [
  [
    'path',
    {
      d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
    },
  ],
  ['circle', { cx: 12, cy: 12, r: 3 }],
]
export const EYE_OFF: IconNode = [
  [
    'path',
    {
      d: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49',
    },
  ],
  ['path', { d: 'M14.084 14.158a3 3 0 0 1-4.242-4.242' }],
  [
    'path',
    {
      d: 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143',
    },
  ],
  ['path', { d: 'm2 2 20 20' }],
]
const LEFT: IconNode = [['path', { d: 'm15 18-6-6 6-6' }]]
const RIGHT: IconNode = [['path', { d: 'm9 18 6-6-6-6' }]]
const UP: IconNode = [['path', { d: 'm18 15-6-6-6 6' }]]
const DOWN: IconNode = [['path', { d: 'm6 9 6 6 6-6' }]]

export function CloseMark({ size = 16 }: { size?: number }) {
  return <Icon icon={CLOSE} size={size} />
}

// The two that follow the reading. `rtl:` rather than another icon: it asks the
// page, which may be right-to-left with no `HozoI18n` to say so.
export function BackMark() {
  return (
    <View className="rtl:rotate-180">
      <Icon icon={LEFT} size={18} />
    </View>
  )
}
export function ForwardMark() {
  return (
    <View className="rtl:rotate-180">
      <Icon icon={RIGHT} size={18} />
    </View>
  )
}

export function UpMark() {
  return <Icon icon={UP} size={16} />
}
export function DownMark() {
  return <Icon icon={DOWN} size={16} />
}
