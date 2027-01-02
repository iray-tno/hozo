import { FloatingPositioner, LiveRegion, useHozoMessage } from '@hozo/behaviors'
import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useId,
  useRef,
  useState,
} from 'react'

import { chosenOptions, lastRemovable, toggleChosen } from './combobox-chosen.ts'
import {
  type Autocomplete,
  activeAfter,
  filterOptions,
  inlineCompletion,
} from './combobox-rules.ts'

export interface HozoComboboxOption<T> {
  value: T
  label: string
  render?: ReactNode
  disabled?: boolean
}

interface Shared<T> {
  options: readonly HozoComboboxOption<T>[]
  autocomplete?: Autocomplete
  match?: 'starts' | 'contains'
  accessibilityLabel?: string
  placeholder?: string
  /**
   * The list open on mount, nothing active, as `Menu`'s and `Popover`'s
   * can be. For an audit that has to read the listbox rather than the field.
   */
  defaultOpen?: boolean
  /** Application validation state belongs to the editable field. */
  'aria-invalid'?: boolean | 'false' | 'true' | 'grammar' | 'spelling'
  className?: string
  inputClassName?: string
  listClassName?: string
  optionClassName?: string
  /** What is drawn when nothing matches. */
  emptyClassName?: string
  /** Drawn when nothing matches; "No results" unless given. */
  emptyMessage?: ReactNode
}

export interface HozoComboboxSingleProps<T> extends Shared<T> {
  multiple?: false
  value?: T
  onValueChange?: (value: T) => void
}

export interface HozoComboboxMultipleProps<T> extends Shared<T> {
  /**
   * Several can be chosen. The list stays open after a choice, choosing one
   * again takes it away, and what is chosen is listed before the field.
   */
  multiple: true
  value?: readonly T[]
  defaultValue?: readonly T[]
  onValueChange?: (value: T[]) => void
  /** The list of what is chosen, before the field. */
  chosenClassName?: string
  /** One chosen value, which holds its label and its remove button. */
  chosenItemClassName?: string
  removeClassName?: string
  /** What each remove button shows; `×` by default. Hidden from readers. */
  removeIcon?: ReactNode
  /** Added to the option the arrow keys have moved to. */
  activeOptionClassName?: string
}

export type HozoComboboxProps<T> = HozoComboboxSingleProps<T> | HozoComboboxMultipleProps<T>

const join = (...classes: (string | undefined)[]) => classes.filter(Boolean).join(' ') || undefined

// A signature for each, because `value` does not say which of the two it is. From
// their union TypeScript 5 and 6 read the list that a `multiple` one is given as
// the value of a single option, and then none of the options fits. The union stays
// last, for a component that passes its own props on.
export function HozoCombobox<T>(props: HozoComboboxMultipleProps<T>): JSX.Element
export function HozoCombobox<T>(props: HozoComboboxSingleProps<T>): JSX.Element
export function HozoCombobox<T>(props: HozoComboboxProps<T>): JSX.Element
export function HozoCombobox<T>(props: HozoComboboxProps<T>) {
  const {
    options,
    autocomplete = 'list',
    match = 'starts',
    accessibilityLabel,
    placeholder,
    defaultOpen = false,
    'aria-invalid': invalid,
    className,
    inputClassName,
    listClassName,
    optionClassName,
    emptyClassName,
    emptyMessage,
  } = props
  const message = useHozoMessage()
  const empty = emptyMessage === undefined ? message('hozo.combobox.empty') : emptyMessage
  const base = useId()
  const several = props.multiple === true ? props : undefined
  const [own, setOwn] = useState<readonly T[]>(several?.defaultValue ?? [])
  const chosen = several ? (several.value ?? own) : undefined
  const shown = chosen ? chosenOptions(options, chosen) : []
  const [removed, setRemoved] = useState('')
  const [query, setQuery] = useState(
    () =>
      (several ? undefined : options.find((option) => option.value === props.value)?.label) ?? '',
  )
  const [open, setOpen] = useState(defaultOpen)
  const [active, setActive] = useState<number | null>(null)
  const input = useRef<HTMLInputElement | null>(null)
  const deleting = useRef(false)

  const visible =
    autocomplete === 'none'
      ? options.map((_, index) => index)
      : filterOptions({ query, labels: options.map((option) => option.label), match })

  const close = useCallback(() => {
    setOpen(false)
    setActive(null)
  }, [])

  const toggle = (option: HozoComboboxOption<T>) => {
    if (!several || !chosen) return
    const next = toggleChosen(chosen, option.value)
    if (several.value === undefined) setOwn(next)
    // Said only when nothing else says it: an option in the list has a state.
    setRemoved('')
    several.onValueChange?.(next)
  }

  const remove = (option: HozoComboboxOption<T>) => {
    toggle(option)
    setRemoved(message('hozo.combobox.removed', { label: option.label }))
  }

  const commit = (at: number) => {
    const index = visible[at] ?? -1
    const option = options[index]
    if (!option || option.disabled) return
    input.current?.focus()
    if (several) {
      toggle(option)
      // The whole list again, for the next one, with the highlight still here.
      setQuery('')
      setActive(index)
      return
    }
    setQuery(option.label)
    if (props.multiple !== true) props.onValueChange?.(option.value)
    close()
  }

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const typed = event.target.value
    setQuery(typed)
    setOpen(true)
    setActive(null)

    if (autocomplete !== 'both') return
    const first = filterOptions({ query: typed, labels: options.map((o) => o.label), match })[0]
    const completion = inlineCompletion(typed, options[first ?? -1]?.label, deleting.current)
    if (!completion) return
    setQuery(completion.value)
    queueMicrotask(() => {
      input.current?.setSelectionRange(completion.selectionStart, completion.selectionEnd)
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    deleting.current = event.key === 'Backspace' || event.key === 'Delete'
    // The IME's own keys while it converts: its arrows, its Enter, its Escape.
    // Safari's last one comes after the composition, as key code 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActive(activeAfter(event.key, null, visible.length))
        return
      }
      setActive(activeAfter(event.key, active, visible.length))
      return
    }
    // Not while the key is held: it is still taking letters away.
    if (event.key === 'Backspace' && query === '' && !event.repeat) {
      const last = lastRemovable(shown)
      if (last) remove(last)
      return
    }
    if (event.key === 'Enter' && open && active !== null) {
      event.preventDefault()
      commit(active)
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      if (open) close()
      else setQuery('')
      return
    }
  }

  const activeId = active !== null ? `${base}-option-${visible[active]}` : undefined

  return (
    <div className={className}>
      {several && shown.length > 0 ? (
        <ul
          // biome-ignore lint/a11y/noRedundantRoles: Safari drops the role of a list drawn without markers
          role="list"
          aria-label={message('hozo.combobox.chosen')}
          className={several.chosenClassName}
        >
          {shown.map((option) => (
            <li key={`chosen-${options.indexOf(option)}`} className={several.chosenItemClassName}>
              <span>{option.label}</span>
              {option.disabled ? null : (
                <button
                  type="button"
                  className={several.removeClassName}
                  aria-label={message('hozo.chip.remove', { label: option.label })}
                  onClick={() => {
                    remove(option)
                    // The button goes away with the value, and focus with it.
                    input.current?.focus()
                  }}
                >
                  <span aria-hidden="true">{several.removeIcon ?? '×'}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={accessibilityLabel}
        aria-expanded={open}
        aria-controls={open ? `${base}-list` : undefined}
        aria-activedescendant={activeId}
        aria-autocomplete={autocomplete}
        aria-invalid={invalid}
        autoComplete="off"
        placeholder={placeholder}
        className={inputClassName}
        value={query}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      {open ? (
        <FloatingPositioner
          anchorRef={input}
          placement="bottom-start"
          matchAnchorWidth
          offset={4}
          flip
          shift
          className="z-50"
        >
          {() => (
            <div
              role="listbox"
              id={`${base}-list`}
              aria-label={accessibilityLabel}
              aria-multiselectable={several ? true : undefined}
              className={listClassName}
            >
              {visible.length === 0 ? (
                <div className={emptyClassName}>{empty}</div>
              ) : (
                visible.map((index, at) => {
                  const option = options[index]
                  if (!option) return null
                  return (
                    <div
                      key={`option-${index}`}
                      role="option"
                      data-hozo-pressable=""
                      id={`${base}-option-${index}`}
                      // With one value it is where the arrows are; with
                      // several it is what is chosen.
                      aria-selected={chosen ? chosen.includes(option.value) : at === active}
                      aria-disabled={option.disabled || undefined}
                      className={
                        several && at === active
                          ? join(optionClassName, several.activeOptionClassName)
                          : optionClassName
                      }
                      onMouseDown={(event) => {
                        event.preventDefault()
                        commit(at)
                      }}
                    >
                      {option.render ?? option.label}
                    </div>
                  )
                })
              )}
            </div>
          )}
        </FloatingPositioner>
      ) : null}
      {several ? <LiveRegion>{removed}</LiveRegion> : null}
    </div>
  )
}

export {
  type Autocomplete,
  HozoCombobox as Combobox,
  type HozoComboboxMultipleProps as ComboboxMultipleProps,
  type HozoComboboxOption as ComboboxOption,
  type HozoComboboxProps as ComboboxProps,
  type HozoComboboxSingleProps as ComboboxSingleProps,
}
