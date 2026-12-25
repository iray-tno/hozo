/**
 * A listbox with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is theirs: the roving tab stop, the arrows, typeahead, the
 * difference between one selection and several, and `aria-multiselectable`
 * saying which it is. This file draws a bordered box and a chosen row.
 *
 * ## The chosen row is not only a colour
 *
 * `aria-selected:bg-hozo-accent-subtle` and a weight change, together. A
 * background alone fails WCAG 1.4.1 -- "colour is not the only visual means of
 * conveying information" -- and the weight is what survives a monochrome
 * display, a colour-blind reader and a printout. The single-select case makes
 * this sharper than it sounds: a list where the chosen row is a pale tint and
 * nothing else is a list whose answer disappears at a glance.
 *
 * A `::before` tick would be the other way to do it, and it costs a column of
 * padding on every row in a control that is often a dropdown's inside. The
 * weight is cheaper and reads at the same distance.
 *
 * ## Chosen and disabled at once
 *
 * A choice that can no longer be changed is both, and the accent would say it
 * still can. Such a row keeps its fill and its weight, which say it is the
 * chosen one, in the grey of a disabled button. The two have to be named
 * together for that: of `aria-disabled:` and `aria-selected:` alone, the later
 * one in the sheet wins, property by property.
 *
 * ## `max-h-60 overflow-y-auto`
 *
 * A listbox with more options than fit is the normal case, and a scroll
 * container is how it behaves rather than pushing the page. The pattern moves
 * focus with the arrows and the browser scrolls a focused element into view,
 * so keyboard and pointer agree without this file knowing anything about it.
 *
 * ## In a contrast theme
 *
 * The browser drops the chosen row's fill there (`toggle.tsx` says how), so
 * the row takes the theme's own pair of colours for what is chosen. The pair
 * alone would hide the text: the browser draws a box of the page's colour
 * behind it. `forced-color-adjust-none` stops that, and with it everything the
 * browser would have done for the row, so its ring and whatever a caller draws
 * inside it get the theme's colours here too.
 *
 * A list with that class keeps the order it is written in, not Tailwind's. So
 * `aria-disabled:` stands before `aria-selected:`, as Tailwind has them.
 */

import { cx } from '@hozo/core'
import {
  type ListboxMultipleProps,
  Listbox as ListboxPattern,
  type ListboxProps,
  type ListboxSingleProps,
} from '@hozo/patterns'
import type { JSX } from 'react'

/**
 * Distributed over the union, for the reason `Accordion` gives at more length:
 * `Omit<A | B, K>` collapses the two halves and takes the `multiple`
 * discriminant with them, which would let a single-select listbox be handed an
 * array of values.
 */
type Styled<P> = P extends unknown ? Omit<P, 'optionClassName'> : never

export type HozoListboxProps<T> = Styled<ListboxProps<T>>
export type { ListboxOption as HozoListboxOption } from '@hozo/patterns'

const box =
  'flex flex-col gap-1 max-h-60 overflow-y-auto rounded-hozo-surface border border-hozo-border bg-hozo-surface text-hozo-text-body p-1'

const option =
  'cursor-pointer rounded-hozo-control px-3 py-2 text-sm text-hozo-text hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-disabled:text-hozo-text-subtle aria-disabled:cursor-not-allowed aria-selected:bg-hozo-accent-subtle aria-selected:font-semibold aria-selected:text-hozo-accent-text aria-disabled:hover:bg-transparent aria-disabled:aria-selected:bg-hozo-surface-raised aria-disabled:aria-selected:text-hozo-text-subtle web:forced-colors:aria-disabled:text-[GrayText] web:forced-colors:aria-selected:forced-color-adjust-none web:forced-colors:aria-selected:bg-[Highlight] web:forced-colors:aria-selected:text-[HighlightText] web:forced-colors:aria-selected:[&_*]:bg-transparent web:forced-colors:aria-selected:[&_*]:text-inherit web:forced-colors:aria-selected:outline-[Highlight] web:forced-colors:aria-disabled:aria-selected:bg-[GrayText] web:forced-colors:aria-disabled:aria-selected:text-[Canvas]'

// The pattern's signatures, for the pattern's reason.
function StyledListbox<T>(props: Styled<ListboxMultipleProps<T>>): JSX.Element
function StyledListbox<T>(props: Styled<ListboxSingleProps<T>>): JSX.Element
function StyledListbox<T>(props: HozoListboxProps<T>): JSX.Element
function StyledListbox<T>({ className, ...rest }: HozoListboxProps<T>) {
  return (
    <ListboxPattern
      // The cast is the price of the distributed type above: JSX resolves a
      // spread of a union poorly. The discriminant is intact where the caller
      // writes it, which is where it earns its keep.
      {...(rest as ListboxProps<T>)}
      className={cx(box, className)}
      optionClassName={option}
    />
  )
}

export {
  type HozoListboxProps as ListboxProps,
  StyledListbox as HozoListbox,
  StyledListbox as Listbox,
}
