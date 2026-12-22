/**
 * Several checkboxes under one question, and the box that means all of them
 * (#2932).
 *
 * `<fieldset>` and `<legend>`: a reader entering the group says the question,
 * and the error and the description after it. Each box is a tab stop of its
 * own, as native checkboxes are: unlike radios, they are separate answers.
 *
 * With an error, every box is marked invalid as well. The group is the thing
 * that is wrong, but a box is what can take focus, so that is where `Form`
 * stops a submission.
 */

import { type ReactNode, useId, useState } from 'react'
import { allState, toggleAll, toggleOne } from './checkbox-group-state.ts'
import type { HozoControlIndicatorClasses } from './control-indicator-classes.ts'
import { optionKey } from './option-key.ts'
import { HozoCheckbox, type HozoCheckedState } from './toggle.tsx'

export interface HozoCheckboxOption<T> {
  /** An identity of the caller's own, when the value has none, as in `RadioGroup`. */
  id?: string
  value: T
  label: ReactNode
  /** Keeps its value, and does not count towards "all". */
  disabled?: boolean
}

export interface HozoCheckboxGroupProps<T> {
  /** The question. Shown, and the group's name. */
  label: string
  options: readonly HozoCheckboxOption<T>[]
  value?: readonly T[]
  defaultValue?: readonly T[]
  /** The whole choice, in the order of the options. */
  onValueChange?: (value: T[]) => void
  /** Adds a box that chooses or clears every option, with this name. */
  selectAllLabel?: string
  /** The rules. Read after the error. */
  description?: string
  /** What is wrong. Its presence is what makes the group invalid. */
  error?: string
  className?: string
  labelClassName?: string
  descriptionClassName?: string
  errorClassName?: string
  /** The class list for each box, select-all included. */
  optionClassName?: string
  /** The class list for the box around the options, under select-all. */
  listClassName?: string
  indicator?: (state: {
    checked: HozoCheckedState
    disabled: boolean
  }) => HozoControlIndicatorClasses
}

export function HozoCheckboxGroup<T>({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  selectAllLabel,
  description,
  error,
  className,
  labelClassName,
  descriptionClassName,
  errorClassName,
  optionClassName,
  listClassName,
  indicator,
}: HozoCheckboxGroupProps<T>) {
  const base = useId()
  const [own, setOwn] = useState<readonly T[]>(defaultValue ?? [])
  const chosen = value ?? own
  const change = (next: T[]) => {
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }
  const describedBy =
    [error === undefined ? '' : `${base}-error`, description === undefined ? '' : `${base}-hint`]
      .filter(Boolean)
      .join(' ') || undefined
  const box = { className: optionClassName, indicator, invalid: error !== undefined }

  return (
    <fieldset className={className} aria-describedby={describedBy}>
      <legend className={labelClassName}>{label}</legend>
      {description === undefined ? null : (
        <span id={`${base}-hint`} className={descriptionClassName}>
          {description}
        </span>
      )}
      {error === undefined ? null : (
        <span id={`${base}-error`} role="alert" className={errorClassName}>
          {error}
        </span>
      )}
      {selectAllLabel === undefined ? null : (
        <HozoCheckbox
          {...box}
          checked={allState(options, chosen)}
          disabled={options.every((option) => option.disabled)}
          onCheckedChange={() => change(toggleAll(options, chosen))}
        >
          {selectAllLabel}
        </HozoCheckbox>
      )}
      <div className={listClassName}>
        {options.map((option, at) => (
          <HozoCheckbox
            key={optionKey(option.value, option.id, at)}
            {...box}
            checked={chosen.includes(option.value)}
            disabled={option.disabled}
            onCheckedChange={() => change(toggleOne(options, chosen, option.value))}
          >
            {option.label}
          </HozoCheckbox>
        ))}
      </div>
    </fieldset>
  )
}

export {
  HozoCheckboxGroup as CheckboxGroup,
  type HozoCheckboxGroupProps as CheckboxGroupProps,
  type HozoCheckboxOption as CheckboxOption,
}
