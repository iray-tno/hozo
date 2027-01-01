/**
 * A progress bar and a spinner, with a look (#2657).
 *
 * `@hozo/semantics`' `Progress` is a `<progress>` on the Web, which a
 * stylesheet can colour only through vendor pseudo-elements React Native has
 * no equivalent for. So these are drawn from Views on both platforms, a
 * track and a fill, and say what they are with the same props everywhere:
 * `role="progressbar"`, a name, and -- when the amount is known -- a value,
 * which the Web half writes as `aria-valuenow` and React Native reads as
 * `accessibilityValue`.
 *
 * ## Determinate or not is whether there is a `value`
 *
 * A bar without a value is busy without knowing how far along it is: no
 * value is read, and the fill pulses instead of growing. A spinner is
 * always that. Both are still under reduced motion (`motion-safe:`), which
 * leaves a fill or a ring that is visibly there and not moving.
 *
 * ## The name
 *
 * A progress bar has no visible text of its own, so it needs a name: what is
 * loading ("Uploading photo.jpg"). The spinner defaults to "Loading",
 * translatable as `hozo.spinner.label`. A spinner beside words that already
 * say "Saving..." should be `decorative`, so it is not read twice.
 */

import { cx, hozoBaseMessages, useHozoI18n, View } from '@hozo/core'

export interface HozoProgressProps {
  /** How far along, from 0 to `max`. Leave it out when nobody knows. */
  value?: number
  /** The amount `value` is out of. 100 unless given. */
  max?: number
  /** What is in progress: "Uploading photo.jpg". */
  accessibilityLabel?: string
  /** The width, and anything else about the track: `w-64`. */
  className?: string
  testID?: string
}

export type HozoSpinnerSize = 'sm' | 'md' | 'lg'

export interface HozoSpinnerProps {
  size?: HozoSpinnerSize
  /** What is loading. "Loading" unless given. */
  accessibilityLabel?: string
  /**
   * Not read, when the words beside it already say it: no role and no name,
   * so there is nothing for a reader to stop on, on either platform.
   */
  decorative?: boolean
  className?: string
  testID?: string
}

// The outline and the fill's second colour are for a contrast theme, which
// drops both boxes. See `toggle.tsx`.
const track =
  'h-2 w-full overflow-hidden rounded-full bg-hozo-surface-raised web:forced-colors:outline-1 web:forced-colors:-outline-offset-1'
const fill = 'h-full rounded-full bg-hozo-accent web:forced-colors:bg-[Highlight]'
// Not a sliding stripe: React Native has no keyframes for an arbitrary
// translation, and a pulse reads as "working" on both platforms.
const busy =
  'h-full w-full rounded-full bg-hozo-accent opacity-60 motion-safe:animate-pulse web:forced-colors:bg-[Highlight]'

// The box is sized here and takes the caller's classes; the ring turns
// inside it. A caller's class list is merged at run time, and on React Native
// a runtime-merged list cannot carry an animation, so the spinning classes
// are a separate layer the compiler reads whole -- as Skeleton's pulse is.
const boxSm = 'size-4'
const boxMd = 'size-6'
const boxLg = 'size-10'
// In a contrast theme all four sides would have one colour, and nothing would
// be seen to turn.
const ring =
  'size-full rounded-full border-2 border-hozo-border border-t-hozo-accent motion-safe:animate-spin web:forced-colors:border-[Canvas] web:forced-colors:border-t-[Highlight]'
const ringThick =
  'size-full rounded-full border-4 border-hozo-border border-t-hozo-accent motion-safe:animate-spin web:forced-colors:border-[Canvas] web:forced-colors:border-t-[Highlight]'

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max)
}

export function HozoProgress({
  value,
  max = 100,
  accessibilityLabel,
  className,
  testID,
}: HozoProgressProps) {
  const known = value !== undefined && Number.isFinite(value) && max > 0
  // Read as a whole percentage, as React Native reads one: Android takes
  // whole numbers, so 0.5 of 1 would otherwise be "0" (#789).
  const percent = known ? Math.round((clamp(value, max) / max) * 100) : 0
  // No value is the busy bar: no `aria-value*` at all, which is what tells a
  // reader the amount is unknown rather than zero.
  return (
    <View
      role="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={known ? { min: 0, max: 100, now: percent } : undefined}
      className={cx(track, className)}
      testID={testID}
    >
      {known ? (
        <View className={fill} style={{ width: `${percent}%` }} />
      ) : (
        <View className={busy} />
      )}
    </View>
  )
}

export function HozoSpinner({
  size = 'md',
  accessibilityLabel,
  decorative = false,
  className,
  testID,
}: HozoSpinnerProps) {
  const { translate } = useHozoI18n()
  const fallback = hozoBaseMessages['hozo.spinner.label']
  const label =
    accessibilityLabel ?? (translate ? translate('hozo.spinner.label', {}, fallback) : fallback)
  return (
    <View
      role={decorative ? undefined : 'progressbar'}
      accessibilityLabel={decorative ? undefined : label}
      className={cx(size === 'sm' ? boxSm : size === 'lg' ? boxLg : boxMd, className)}
      testID={testID}
    >
      {size === 'lg' ? <View className={ringThick} /> : <View className={ring} />}
    </View>
  )
}

export {
  HozoProgress as Progress,
  type HozoProgressProps as ProgressProps,
  HozoSpinner as Spinner,
  type HozoSpinnerProps as SpinnerProps,
  type HozoSpinnerSize as SpinnerSize,
}
