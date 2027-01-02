/**
 * A combobox with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is theirs and it is the most intricate control in the package:
 * the filtering, the inline completion, `aria-activedescendant` moving without
 * focus leaving the input, the popup's `aria-controls`/`aria-expanded` pair,
 * committing on Enter and on a pointer down that does not blur the field. This
 * file draws a field and a list.
 *
 * ## `aria-selected` here means *highlighted*, not *chosen*
 *
 * The pattern sets it on the **active** option -- the one the arrows have moved
 * to -- because that is what ARIA's combobox pattern asks for: the chosen value
 * lives in the input, and the popup's job is to show where you are in it. So
 * this list's `aria-selected:` styling is a highlight and reads like one, which
 * is the opposite emphasis from `Listbox`, where the same attribute means the
 * answer and is drawn with a weight change.
 *
 * Getting that backwards is not a style mistake, it is a lie about state: a
 * combobox whose highlighted row looks chosen tells you that arrowing past an
 * option selected it.
 *
 * With `multiple` the attribute does mean chosen, because the chosen values
 * are no longer in the input. So that list wears `Listbox`'s weight change, and
 * the highlight is a class of its own.
 *
 * ## The field's class list is `Input`'s, written out again
 *
 * The pattern renders a plain `<input>`; `Input` wraps the `TextInput`
 * primitive. Two elements, two lowerings, so two literals -- the reason `Menu`
 * gives for its trigger. What they must not do is drift, which is what
 * `combobox.test.ts` checks by reading both out of the source.
 *
 * `matchAnchorWidth` is the pattern's, so the list is the field's width without
 * this file saying so.
 */

import {
  type ComboboxMultipleProps,
  Combobox as ComboboxPattern,
  type ComboboxSingleProps,
} from '@hozo/patterns'
import type { JSX } from 'react'
import { CloseMark } from './marks.tsx'

type Drawn =
  | 'inputClassName'
  | 'listClassName'
  | 'optionClassName'
  | 'emptyClassName'
  | 'chosenClassName'
  | 'chosenItemClassName'
  | 'removeClassName'
  | 'removeIcon'
  | 'activeOptionClassName'

type Single<T> = Omit<ComboboxSingleProps<T>, Drawn>
type Multiple<T> = Omit<ComboboxMultipleProps<T>, Drawn>

export type HozoComboboxProps<T> = Single<T> | Multiple<T>
export type { ComboboxOption as HozoComboboxOption } from '@hozo/patterns'

const field =
  'w-full rounded-hozo-control border bg-hozo-surface px-3 py-2 text-sm text-hozo-text border-hozo-border-strong placeholder:text-hozo-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-[invalid=true]:border-hozo-danger disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle disabled:cursor-not-allowed resize-none'

const list =
  'flex flex-col gap-1 max-h-60 overflow-y-auto rounded-hozo-surface border border-hozo-border bg-hozo-surface text-hozo-text-body p-1 shadow-hozo-surface'

/**
 * A highlight and not a selection: a tint and the active-descendant outline.
 *
 * No weight change, deliberately -- that is `Listbox`'s way of saying "this is
 * the answer", and the two must not look the same.
 * Focus remains on the input, so a focus-visible rule on an option never
 * matched on Web. Drive the option outline from its actual active state on
 * both platforms instead of borrowing the input's focus on Native.
 */
const option =
  'cursor-pointer rounded-hozo-control px-3 py-2 text-sm text-hozo-text hover:bg-hozo-surface-hover aria-selected:outline-2 aria-selected:outline-offset-2 aria-selected:outline-hozo-focus aria-selected:bg-hozo-accent-subtle aria-disabled:text-hozo-text-subtle aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent web:forced-colors:aria-disabled:text-[GrayText]'

// The chosen ones' colours when disabled and in a contrast theme, and the order
// of the states, are `listbox.tsx`'s. In a contrast theme the ring of the
// highlighted row lies on their fill, so it is drawn further in there and in
// the text's colour.
const optionOfSeveral =
  'cursor-pointer rounded-hozo-control px-3 py-2 text-sm text-hozo-text hover:bg-hozo-surface-hover aria-disabled:text-hozo-text-subtle aria-disabled:cursor-not-allowed aria-selected:bg-hozo-accent-subtle aria-selected:font-semibold aria-selected:text-hozo-accent-text aria-disabled:hover:bg-transparent aria-disabled:aria-selected:bg-hozo-surface-raised aria-disabled:aria-selected:text-hozo-text-subtle web:forced-colors:aria-disabled:text-[GrayText] web:forced-colors:aria-selected:forced-color-adjust-none web:forced-colors:aria-selected:bg-[Highlight] web:forced-colors:aria-selected:text-[HighlightText] web:forced-colors:aria-selected:[&_*]:bg-transparent web:forced-colors:aria-selected:[&_*]:text-inherit web:forced-colors:aria-selected:outline-[HighlightText] web:forced-colors:aria-selected:-outline-offset-4 web:forced-colors:aria-disabled:aria-selected:bg-[GrayText] web:forced-colors:aria-disabled:aria-selected:text-[Canvas]'
const active = 'outline-2 -outline-offset-2 outline-hozo-focus'

// As `CommandPalette`'s, in the padding of an option.
const empty = 'px-3 py-2 text-center text-sm text-hozo-text-subtle'

const chosen = 'm-0 flex list-none flex-row flex-wrap gap-2 p-0 pb-2'
// `Chip`'s pill and its remove button, for the reason the field gives above.
const chosenItem =
  'inline-flex flex-row items-center gap-1 rounded-full border border-hozo-border bg-hozo-surface px-4 py-1 text-sm leading-6 text-hozo-text-body'
const remove =
  '-me-3 inline-flex size-6 items-center justify-center rounded-full border-0 bg-transparent p-0 text-hozo-text-muted cursor-pointer hover:bg-hozo-surface-hover hover:text-hozo-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'

// Compiled output imports HozoCombobox for the pattern below; an export alias
// preserves the public name without colliding with that generated binding.
// It has the pattern's signatures, for the pattern's reason.
function StyledCombobox<T>(props: Multiple<T>): JSX.Element
function StyledCombobox<T>(props: Single<T>): JSX.Element
function StyledCombobox<T>(props: HozoComboboxProps<T>): JSX.Element
function StyledCombobox<T>({ className, ...rest }: HozoComboboxProps<T>) {
  if (rest.multiple)
    return (
      <ComboboxPattern
        {...rest}
        className={className}
        inputClassName={field}
        listClassName={list}
        optionClassName={optionOfSeveral}
        emptyClassName={empty}
        activeOptionClassName={active}
        chosenClassName={chosen}
        chosenItemClassName={chosenItem}
        removeClassName={remove}
        removeIcon={<CloseMark />}
      />
    )
  return (
    <ComboboxPattern
      {...rest}
      className={className}
      inputClassName={field}
      listClassName={list}
      optionClassName={option}
      emptyClassName={empty}
    />
  )
}

export {
  type HozoComboboxProps as ComboboxProps,
  StyledCombobox as HozoCombobox,
  StyledCombobox as Combobox,
}
