/**
 * A chip with a look, wearing `@hozo/patterns`' `Chip` through `@hozo/core`.
 *
 * The behaviour is the pattern's: a filter that is on or off is a toggle
 * (`aria-pressed`), an entry that can be removed has a remove button of its
 * own beside it, and a chip that is both is those two controls rather than
 * one control with two jobs. This file draws a pill and a round button.
 *
 * The chosen look is an `aria-pressed:` variant, not a prop the component
 * reads, because a chip given only `defaultSelected` keeps its state inside
 * the pattern: there is no prop here to choose a colour from. The pattern
 * supplies `aria-pressed` to the class list on both platforms (the style-slot
 * catalog's `Chip` profile), so the same class reaches React Native.
 *
 * With a remove button the pill is a row round two buttons. It is not pressed
 * or disabled itself, so it asks whether they are: `has-aria-pressed:` and
 * `has-disabled:`, which the pattern answers on React Native as well.
 */

import { Chip, type ChipProps, cx } from '@hozo/core'
import { Cross } from './cross.tsx'

export type HozoChipProps = ChipProps

// `flex-row` because a Native View is a column; `inline-flex` because the
// Web element is a `<span>` or a `<button>` that should be as wide as its
// label. `px-4` is 12px and a fifth of the radius more, since a round end takes
// the corners from beside the text. The ring stands off the pill, as it does on a button. The colours
// for a contrast theme and for one that is pressed and disabled, and the order
// of the states, are `listbox.tsx`'s.
const chip =
  'inline-flex flex-row items-center gap-1 rounded-full border border-hozo-border bg-hozo-surface px-4 py-1 text-sm text-hozo-text-body hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle disabled:hover:bg-hozo-surface aria-pressed:border-hozo-accent aria-pressed:bg-hozo-accent-subtle aria-pressed:text-hozo-accent-text disabled:aria-pressed:border-hozo-border-strong disabled:aria-pressed:bg-hozo-surface-raised disabled:aria-pressed:text-hozo-text-subtle web:forced-colors:aria-pressed:forced-color-adjust-none web:forced-colors:aria-pressed:bg-[Highlight] web:forced-colors:aria-pressed:text-[HighlightText] web:forced-colors:aria-pressed:[&_*]:bg-transparent web:forced-colors:aria-pressed:[&_*]:text-inherit web:forced-colors:aria-pressed:outline-[Highlight] web:forced-colors:disabled:aria-pressed:bg-[GrayText] web:forced-colors:disabled:aria-pressed:text-[Canvas] web:forced-colors:aria-pressed:border-transparent web:forced-colors:disabled:aria-pressed:border-transparent'

// The same states, for a pill round two buttons. The one with the label takes
// the pill's padding as well, up to its edge, and has its ring inside. In a
// contrast theme the pill decides for both, whose own colours are not made for
// its fill.
const row =
  'has-disabled:cursor-not-allowed web:has-disabled:*:cursor-not-allowed has-disabled:text-hozo-text-subtle has-disabled:hover:bg-hozo-surface has-aria-pressed:border-hozo-accent has-aria-pressed:bg-hozo-accent-subtle has-aria-pressed:text-hozo-accent-text has-disabled:has-aria-pressed:border-hozo-border-strong has-disabled:has-aria-pressed:bg-hozo-surface-raised has-disabled:has-aria-pressed:text-hozo-text-subtle web:[&>[aria-pressed]]:-m-1 web:[&>[aria-pressed]]:-ms-4 web:[&>[aria-pressed]]:min-w-6 web:[&>[aria-pressed]]:self-stretch web:[&>[aria-pressed]]:rounded-full web:[&>[aria-pressed]]:p-1 web:[&>[aria-pressed]]:ps-4 web:[&>[aria-pressed]]:focus-visible:outline-2 web:[&>[aria-pressed]]:focus-visible:-outline-offset-2 web:[&>[aria-pressed]]:focus-visible:outline-hozo-focus web:forced-colors:has-disabled:border-[GrayText] web:forced-colors:has-disabled:text-[GrayText] web:forced-colors:has-aria-pressed:forced-color-adjust-none web:forced-colors:has-aria-pressed:border-transparent web:forced-colors:has-aria-pressed:bg-[Highlight] web:forced-colors:has-aria-pressed:text-[HighlightText] web:forced-colors:has-aria-pressed:[&_*]:bg-transparent web:forced-colors:has-aria-pressed:[&_*]:text-inherit web:forced-colors:has-aria-pressed:[&_button]:bg-transparent web:forced-colors:has-aria-pressed:[&_button]:text-inherit web:forced-colors:has-aria-pressed:[&_button]:focus-visible:outline-[HighlightText] web:forced-colors:has-disabled:has-aria-pressed:border-transparent web:forced-colors:has-disabled:has-aria-pressed:bg-[GrayText] web:forced-colors:has-disabled:has-aria-pressed:text-[Canvas]'

// 24px, the smallest target the appearance check accepts (WCAG 2.5.8). `-me-3`
// takes the pill's `px-4` down to its `py-1` at this end, so the button shares
// the centre of the round end. `ms-auto` keeps it there when a column stretches
// the pill.
const remove =
  '-me-3 ms-auto inline-flex size-6 items-center justify-center rounded-full text-hozo-text-muted hover:bg-hozo-surface-hover hover:text-hozo-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:text-hozo-text-subtle disabled:hover:bg-transparent'

// Not named `HozoChip` here: compiled output imports a runtime component
// under that name for the `<Chip>` below (#670), so the local binding takes
// another and the export restores the public name.
function StyledChip({ className, removeClassName, removeIcon, ...rest }: HozoChipProps) {
  return (
    <Chip
      {...rest}
      removeIcon={removeIcon ?? <Cross disabled={rest.disabled} />}
      className={cx(chip, row, className)}
      removeClassName={cx(remove, removeClassName)}
    />
  )
}

export { type HozoChipProps as ChipProps, StyledChip as Chip, StyledChip as HozoChip }
