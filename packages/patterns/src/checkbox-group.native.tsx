/**
 * `CheckboxGroup` on React Native. See `checkbox-group.tsx`.
 *
 * There is no fieldset here, and a reader entering a `View` does not say its
 * name. Swiping meets the question, the rules and the error as text before
 * the boxes. Someone who lands on the first box another way, with a keyboard,
 * would not, so that box carries them as its hint.
 */

import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useEffect, useState } from 'react'
import { AccessibilityInfo, Text, View } from 'react-native'
import { allState, toggleAll, toggleOne } from './checkbox-group-state.ts'
import type { HozoControlIndicatorClasses } from './control-indicator-classes.ts'
import { optionKey } from './option-key.ts'
import { HozoCheckbox, type HozoCheckedState } from './toggle.native.tsx'

export interface HozoCheckboxOption<T> {
  id?: string
  value: T
  label: ReactNode
  disabled?: boolean
}

export interface HozoCheckboxGroupProps<T> {
  label: string
  options: readonly HozoCheckboxOption<T>[]
  value?: readonly T[]
  defaultValue?: readonly T[]
  onValueChange?: (value: T[]) => void
  selectAllLabel?: string
  description?: string
  error?: string
  className?: string
  labelClassName?: string
  descriptionClassName?: string
  errorClassName?: string
  optionClassName?: string
  listClassName?: string
  indicator?: (state: {
    checked: HozoCheckedState
    disabled: boolean
  }) => HozoControlIndicatorClasses
}

/** Sentences, so a reader pauses between them. */
const sentences = (parts: readonly (string | undefined)[]) =>
  parts
    .filter((part): part is string => part !== undefined && part !== '')
    .reduce((text, part) => {
      if (!text) return part
      return `${text}${/[.!?。]$/.test(text) ? ' ' : '. '}${part}`
    }, '')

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
  const [own, setOwn] = useState<readonly T[]>(defaultValue ?? [])
  const chosen = value ?? own
  const change = (next: T[]) => {
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }
  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error)
  }, [error])

  const hint = sentences([label, error, description])
  const none = options.every((option) => option.disabled)
  const first =
    selectAllLabel !== undefined && !none ? -1 : options.findIndex((option) => !option.disabled)
  const box = { className: optionClassName, indicator, invalid: error !== undefined }

  return (
    <View accessibilityLabel={label} style={hozoClasses(className)}>
      <Text style={hozoClasses(labelClassName)}>{label}</Text>
      {description === undefined ? null : (
        <Text style={hozoClasses(descriptionClassName)}>{description}</Text>
      )}
      {error === undefined ? null : <Text style={hozoClasses(errorClassName)}>{error}</Text>}
      {selectAllLabel === undefined ? null : (
        <HozoCheckbox
          {...box}
          accessibilityHint={first === -1 ? hint : undefined}
          checked={allState(options, chosen)}
          disabled={none}
          onCheckedChange={() => change(toggleAll(options, chosen))}
        >
          {selectAllLabel}
        </HozoCheckbox>
      )}
      <View style={hozoClasses(listClassName)}>
        {options.map((option, at) => (
          <HozoCheckbox
            key={optionKey(option.value, option.id, at)}
            {...box}
            accessibilityHint={at === first ? hint : undefined}
            checked={chosen.includes(option.value)}
            disabled={option.disabled}
            onCheckedChange={() => change(toggleOne(options, chosen, option.value))}
          >
            {option.label}
          </HozoCheckbox>
        ))}
      </View>
    </View>
  )
}

export {
  HozoCheckboxGroup as CheckboxGroup,
  type HozoCheckboxGroupProps as CheckboxGroupProps,
  type HozoCheckboxOption as CheckboxOption,
}
