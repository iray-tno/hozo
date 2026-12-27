/**
 * A select with a look, wearing `@hozo/patterns`.
 *
 * The closed field is `NativeSelect`'s, so that the two can stand in one form,
 * with our own chevron. The open list is `Combobox`'s panel on the Web and
 * `BottomSheet`'s sheet on React Native.
 *
 * ## Two marks, for two facts
 *
 * The option that is chosen has the accent and a heavier weight, as in
 * `Listbox`; if it is disabled as well, it keeps the weight and is grey. The
 * option the keys are on has a tint and a ring. They are often the same row and
 * must not look the same when they are not. The ring is written twice: on React
 * Native a row takes the focus itself, and on the Web focus stays on the field
 * and the pattern says which row is active.
 *
 * Every list is written out here and not imported: each stays one literal the
 * compiler can read. `select.test.ts` holds the copies to their originals.
 */

import {
  type SelectGroup as HozoSelectGroup,
  type SelectOption as HozoSelectOption,
  Select as SelectPattern,
  type SelectProps,
} from '@hozo/patterns'

export type { HozoSelectGroup, HozoSelectOption }
export type HozoSelectProps = Omit<
  SelectProps,
  | 'className'
  | 'valueClassName'
  | 'placeholderClassName'
  | 'indicatorClassName'
  | 'listClassName'
  | 'groupClassName'
  | 'groupLabelClassName'
  | 'optionClassName'
  | 'activeOptionClassName'
  | 'optionTextClassName'
  | 'descriptionClassName'
  | 'sheetRootClassName'
  | 'scrimClassName'
  | 'sheetClassName'
>

const field =
  'flex flex-row items-center justify-between gap-2 text-left cursor-pointer w-full rounded-hozo-control border bg-hozo-surface px-3 py-2 text-sm leading-6 text-hozo-text border-hozo-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-[invalid=true]:border-hozo-danger disabled:bg-hozo-surface-raised disabled:text-hozo-text-subtle disabled:cursor-not-allowed'
const value = 'min-w-0 flex-1'
const placeholder = 'min-w-0 flex-1 text-hozo-text-subtle'
const chevron = 'size-2 shrink-0 rotate-45 border-b-2 border-r-2 border-hozo-text-muted'
const list =
  'flex flex-col max-h-80 overflow-y-auto rounded-hozo-surface border border-hozo-border bg-hozo-surface text-hozo-text-body p-1 shadow-hozo-surface'
const group = 'flex flex-col'
const groupLabel = 'px-3 pt-3 pb-1 text-xs font-medium text-hozo-text-muted'
// The chosen one's colours in a contrast theme are `listbox.tsx`'s. The ring of
// the row the arrows are on lies on that fill, so there it is drawn further in
// and in the text's colour.
const option =
  'flex flex-row items-center gap-2 cursor-pointer rounded-hozo-control px-3 py-2 text-sm leading-6 text-hozo-text hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-hozo-focus aria-selected:font-semibold aria-selected:text-hozo-accent-text aria-disabled:text-hozo-text-subtle aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent aria-disabled:aria-selected:text-hozo-text-subtle web:forced-colors:aria-disabled:text-[GrayText] web:forced-colors:aria-selected:forced-color-adjust-none web:forced-colors:aria-selected:bg-[Highlight] web:forced-colors:aria-selected:text-[HighlightText] web:forced-colors:aria-selected:[&_*]:bg-transparent web:forced-colors:aria-selected:[&_*]:text-inherit web:forced-colors:aria-selected:outline-[HighlightText] web:forced-colors:aria-selected:-outline-offset-4 web:forced-colors:aria-disabled:aria-selected:bg-[GrayText] web:forced-colors:aria-disabled:aria-selected:text-[Canvas]'
const active = 'bg-hozo-surface-hover outline-2 -outline-offset-2 outline-hozo-focus'
const optionText = 'flex min-w-0 flex-1 flex-col'
const describe = 'text-xs font-normal text-hozo-text-muted'
const sheetRoot = 'fixed inset-0 z-50 flex flex-row items-end justify-center'
const scrim =
  'absolute inset-0 bg-hozo-scrim/50 transition-opacity duration-200 ease-out starting:opacity-0 data-[state=closed]:opacity-0'
const sheet =
  'relative flex w-full max-w-lg flex-col gap-4 max-h-[85vh] overflow-y-auto rounded-t-hozo-panel border border-hozo-border bg-hozo-surface p-6 text-hozo-text-body shadow-hozo-surface transition duration-200 ease-out starting:opacity-0 data-[state=closed]:opacity-0 motion-safe:starting:translate-y-full motion-safe:data-[state=closed]:translate-y-full data-[hozo-dragging=true]:transition-none'

// Compiled output imports HozoSelect for the pattern below; an export alias
// keeps the public name clear of that binding, as in `combobox.tsx`.
function StyledSelect(props: HozoSelectProps) {
  return (
    <SelectPattern
      {...props}
      className={field}
      valueClassName={value}
      placeholderClassName={placeholder}
      indicatorClassName={chevron}
      listClassName={list}
      groupClassName={group}
      groupLabelClassName={groupLabel}
      optionClassName={option}
      activeOptionClassName={active}
      optionTextClassName={optionText}
      descriptionClassName={describe}
      sheetRootClassName={sheetRoot}
      scrimClassName={scrim}
      sheetClassName={sheet}
    />
  )
}

export {
  type HozoSelectGroup as SelectGroup,
  type HozoSelectOption as SelectOption,
  type HozoSelectProps as SelectProps,
  StyledSelect as HozoSelect,
  StyledSelect as Select,
}
