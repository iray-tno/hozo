/**
 * A platform select with a look, wearing `@hozo/form`.
 *
 * The behaviour is theirs, and on this platform it is a `<select>` and nothing
 * else: no portal, no focus management, no runtime. This file styles the closed
 * box.
 *
 * ## Only the closed box, and that is the honest limit
 *
 * The open list belongs to the operating system and cannot be styled, which is
 * the whole bargain of this component and the reason `@hozo/form`'s README argues
 * *against* platform pickers elsewhere. It survives the argument here because a
 * `<select>` is already the platform's picker on the Web -- it opens the wheel on
 * iOS Safari -- so this is the same decision on both sides rather than ours
 * against theirs. `Listbox` and `Combobox` are the components whose list is ours
 * to draw.
 *
 * The chevron is the user agent's too, for the same reason. Drawing one would mean
 * `appearance-none`, and `appearance-none` on a `<select>` takes the platform
 * rendering away on the mobile browsers this exists for. On React Native the
 * field is ours, with no chevron unless we draw one, so `indicatorClassName`
 * draws the same angle `Accordion` does (#1205); the Web half ignores it.
 *
 * ## The same list as `Input`'s, which is the point
 *
 * A select and a text field sitting in the same form should be the same height
 * with the same border and the same ring. The two lists are written out
 * separately anyway, for the reason `button.tsx` gives -- Hozo compiles a
 * statically readable `className` into a rule, and a shared constant joined at
 * runtime would take the project-wide fallback path -- but they are deliberately
 * the same words.
 *
 * `py-2 leading-6` is 40px tall, the same as `Input` and past WCAG 2.5.8's 24.
 */

import { NativeSelect as NativeSelectBase, type NativeSelectProps } from '@hozo/form'

export type HozoNativeSelectProps = Omit<
  NativeSelectProps,
  'className' | 'indicatorClassName' | 'sheetClassName' | 'scrimClassName' | 'optionClassName'
>

const field =
  'w-full rounded-hozo-control border bg-hozo-surface px-3 py-2 text-sm leading-6 text-hozo-text border-hozo-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-[invalid=true]:border-hozo-danger disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle disabled:cursor-not-allowed'

// Pointing down: see `accordion.tsx` for why `rotate-45` on these two borders does.
const chevron = 'size-2 shrink-0 rotate-45 border-b-2 border-r-2 border-hozo-text-muted'

// What Android shows in place of a system list, which React Native has none
// of: the sheet `select.tsx` draws. Without these it was bare rows at the top
// of the screen, the first under the status bar. iOS and the Web use the
// system's own and read none of them.
const scrim = 'absolute inset-0 bg-hozo-scrim/50'
const sheet =
  'absolute inset-x-0 bottom-0 max-h-[85vh] rounded-t-hozo-panel border border-hozo-border bg-hozo-surface p-4 text-hozo-text-body shadow-hozo-surface'
const option =
  'rounded-hozo-control px-3 py-3 text-base leading-6 text-hozo-text active:bg-hozo-surface-hover aria-selected:font-semibold aria-selected:text-hozo-accent-text aria-disabled:text-hozo-text-subtle'

export function HozoNativeSelect(props: HozoNativeSelectProps) {
  return (
    <NativeSelectBase
      {...props}
      className={field}
      indicatorClassName={chevron}
      scrimClassName={scrim}
      sheetClassName={sheet}
      optionClassName={option}
    />
  )
}

export { HozoNativeSelect as NativeSelect, type HozoNativeSelectProps as NativeSelectProps }
