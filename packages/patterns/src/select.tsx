/**
 * Choose one option from a list that opens (#2933).
 *
 * The WAI-ARIA select-only combobox. Focus stays on the button for as long as
 * the list is open, and `aria-activedescendant` says which option the keys are
 * on, so closing the list has no focus to give back.
 *
 * `NativeSelect` is the platform's own list, which cannot show a description,
 * an icon or a theme. This one can, and draws all of it.
 */

import {
  FloatingPositioner,
  isTypeaheadKey,
  nextSearch,
  searchIndex,
  TYPEAHEAD_TIMEOUT_MS,
} from '@hozo/behaviors'
import { type KeyboardEvent, type ReactNode, useCallback, useId, useRef, useState } from 'react'
import { flatOptions, isGroup, openAt, selectAction } from './select-state.ts'

export interface HozoSelectOption {
  /** A string, as in `NativeSelect`: it is what a form submits. */
  value: string
  /** What is shown, chosen or not, and what typing matches. */
  label: string
  /** A second line in the list. */
  description?: string
  /** A picture before the label in the list. Hidden from readers. */
  icon?: ReactNode
  disabled?: boolean
}

export interface HozoSelectGroup {
  label: string
  options: readonly HozoSelectOption[]
}

export interface HozoSelectProps {
  /** Options, or groups of them. */
  options: readonly (HozoSelectOption | HozoSelectGroup)[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** The list open on mount, as `Combobox`'s can be: for an audit that reads it. */
  defaultOpen?: boolean
  /** Shown while nothing is chosen. */
  placeholder?: string
  accessibilityLabel?: string
  accessibilityLabelledBy?: string
  disabled?: boolean
  /** Submits the value under this name in a Web form. */
  name?: string
  /** What a `Field` hands its control. */
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  'aria-required'?: boolean
  /** React Native's, carried and unused here. */
  accessibilityHint?: string
  nativeID?: string
  /** The field. */
  className?: string
  valueClassName?: string
  placeholderClassName?: string
  /** A decorative node after the value: a chevron. */
  indicatorClassName?: string
  /** The Web's list. */
  listClassName?: string
  groupClassName?: string
  groupLabelClassName?: string
  optionClassName?: string
  /** Added to the option the keys are on. */
  activeOptionClassName?: string
  /** The box around an option's label and description. */
  optionTextClassName?: string
  descriptionClassName?: string
  /** React Native's sheet, unused here. */
  sheetRootClassName?: string
  scrimClassName?: string
  sheetClassName?: string
  testID?: string
  onFocus?: () => void
  onBlur?: () => void
}

export function HozoSelect({
  options: entries,
  value: controlled,
  defaultValue = '',
  onValueChange,
  defaultOpen = false,
  placeholder,
  accessibilityLabel,
  accessibilityLabelledBy,
  disabled,
  name,
  id,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  'aria-required': required,
  className,
  valueClassName,
  placeholderClassName,
  indicatorClassName,
  listClassName,
  groupClassName,
  groupLabelClassName,
  optionClassName,
  activeOptionClassName,
  optionTextClassName,
  descriptionClassName,
  testID,
  onFocus,
  onBlur,
}: HozoSelectProps) {
  const base = useId()
  const [own, setOwn] = useState(defaultValue)
  const [open, setOpen] = useState(defaultOpen)
  const [active, setActive] = useState<number | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef({ text: '', at: 0 })

  const value = controlled ?? own
  const options = flatOptions(entries)
  const chosen = options.find((option) => option.value === value)

  const show = (at: number | null) => {
    setActive(at)
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    search.current = { text: '', at: 0 }
  }
  const choose = (at: number | null) => {
    close()
    const option = at === null ? undefined : options[at]
    if (!option || option.disabled || option.value === value) return
    if (controlled === undefined) setOwn(option.value)
    onValueChange?.(option.value)
  }

  // Only the list scrolls. `scrollIntoView` would move the page as well, and
  // from where the list is before it has been placed.
  const reveal = useCallback((node: HTMLElement | null) => {
    const list = node?.closest<HTMLElement>('[role="listbox"]')
    if (!node || !list) return
    const box = node.getBoundingClientRect()
    const view = list.getBoundingClientRect()
    if (box.top < view.top) list.scrollTop -= view.top - box.top
    else if (box.bottom > view.bottom) list.scrollTop += box.bottom - view.bottom
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.ctrlKey || event.metaKey) return
    const now = Date.now()
    const searching = search.current.text !== '' && now - search.current.at < TYPEAHEAD_TIMEOUT_MS
    if (!event.altKey && isTypeaheadKey(event.key, searching)) {
      event.preventDefault()
      const text = nextSearch(search.current.text, event.key, now - search.current.at)
      search.current = { text, at: now }
      const from = open ? active : openAt(options, value)
      const found = searchIndex(text, {
        labels: options.map((option) => option.label),
        active: from ?? 0,
        disabled: options.flatMap((option, at) => (option.disabled ? [at] : [])),
      })
      show(found ?? from)
      return
    }
    const action = selectAction(event, options, { open, active, value })
    if (!action) return
    if (action.type === 'open' || action.type === 'move') show(action.at)
    else if (action.type === 'choose') choose(active)
    else {
      close()
      // The list is what this Escape closes, and not a dialog around it.
      event.stopPropagation()
    }
    if (action.type !== 'choose' || action.stay) event.preventDefault()
  }

  const row = (option: HozoSelectOption, at: number) => (
    <div
      key={option.value}
      ref={at === active ? reveal : undefined}
      role="option"
      data-hozo-pressable=""
      id={`${base}-option-${at}`}
      aria-selected={option.value === value}
      aria-disabled={option.disabled || undefined}
      className={
        at === active && activeOptionClassName
          ? `${optionClassName ?? ''} ${activeOptionClassName}`.trim()
          : optionClassName
      }
      onMouseMove={() => {
        if (!option.disabled && at !== active) setActive(at)
      }}
      onClick={() => {
        if (!option.disabled) choose(at)
      }}
    >
      {option.icon === undefined ? null : <span aria-hidden="true">{option.icon}</span>}
      <span className={optionTextClassName}>
        <span>{option.label}</span>
        {option.description === undefined ? null : (
          <>
            {' '}
            <span className={descriptionClassName}>{option.description}</span>
          </>
        )}
      </span>
    </div>
  )

  let next = 0
  return (
    <>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        data-hozo-pressable=""
        id={id}
        disabled={disabled}
        data-hozo-disabled={disabled ? '' : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${base}-list` : undefined}
        aria-activedescendant={open && active !== null ? `${base}-option-${active}` : undefined}
        aria-label={accessibilityLabelledBy ? undefined : accessibilityLabel}
        aria-labelledby={accessibilityLabelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid ? 'true' : undefined}
        aria-required={required ? true : undefined}
        data-testid={testID}
        className={className}
        onClick={() => {
          // Safari does not focus a button that is clicked, and the keys and
          // the blur that closes the list both need it.
          trigger.current?.focus()
          if (open) close()
          else show(openAt(options, value))
        }}
        onKeyDown={onKeyDown}
        // Firefox presses a button on Space's keyup, whatever keydown did.
        onKeyUp={(event) => {
          if (event.key === ' ') event.preventDefault()
        }}
        onFocus={onFocus}
        onBlur={() => {
          close()
          onBlur?.()
        }}
      >
        <span className={chosen ? valueClassName : placeholderClassName}>
          {chosen?.label ?? placeholder ?? ''}
        </span>
        {indicatorClassName === undefined ? null : (
          <span aria-hidden="true" className={indicatorClassName} />
        )}
      </button>
      {name === undefined || disabled ? null : <input type="hidden" name={name} value={value} />}
      {open ? (
        <FloatingPositioner
          anchorRef={trigger}
          placement="bottom-start"
          matchAnchorWidth
          offset={4}
          flip
          shift
          topLayer
          className="z-50"
        >
          <div
            role="listbox"
            id={`${base}-list`}
            aria-label={accessibilityLabel}
            aria-labelledby={accessibilityLabel === undefined ? accessibilityLabelledBy : undefined}
            className={listClassName}
            // A press on the list must not blur the button, which closes it.
            onMouseDown={(event) => event.preventDefault()}
          >
            {entries.map((entry) => {
              if (!isGroup(entry)) return row(entry, next++)
              const heading = `${base}-group-${next}`
              return (
                <div
                  key={heading}
                  role="group"
                  aria-labelledby={heading}
                  className={groupClassName}
                >
                  <div id={heading} role="presentation" className={groupLabelClassName}>
                    {entry.label}
                  </div>
                  {entry.options.map((option) => row(option, next++))}
                </div>
              )
            })}
          </div>
        </FloatingPositioner>
      ) : null}
    </>
  )
}

export {
  HozoSelect as Select,
  type HozoSelectGroup as SelectGroup,
  type HozoSelectOption as SelectOption,
  type HozoSelectProps as SelectProps,
}
