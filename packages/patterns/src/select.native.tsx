/**
 * `Select` on React Native (#2933). See `select.tsx`.
 *
 * The list is a sheet of radio options: a finger wants the options at the
 * bottom of the screen, and a reader knows a radio as one of several. The
 * field is a `combobox` with its choice as its value, as `NativeSelect`'s is,
 * so that the choice does not take the place of the name.
 */

import { hozoTextChildren } from '@hozo/behaviors'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { HozoBottomSheet } from './bottom-sheet.native.tsx'
import { type InteractionState, Pressable } from './pressable.native.tsx'
import { flatOptions, isGroup } from './select-state.ts'
import { splitTextStyle } from './text-style.native.ts'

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
  accessibilityHint?: string
  nativeID?: string
  /** The Web's, carried and unused here. */
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  'aria-required'?: boolean
  /** The field. */
  className?: string
  valueClassName?: string
  placeholderClassName?: string
  /** A decorative node after the value: a chevron. */
  indicatorClassName?: string
  /** The Web's list, unused here. */
  listClassName?: string
  groupClassName?: string
  groupLabelClassName?: string
  optionClassName?: string
  /** Added to the option the keys are on, which only the Web has. */
  activeOptionClassName?: string
  /** The box around an option's label and description. */
  optionTextClassName?: string
  descriptionClassName?: string
  /** React Native's sheet. */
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
  accessibilityHint,
  nativeID,
  disabled,
  'aria-invalid': invalid,
  className,
  valueClassName,
  placeholderClassName,
  indicatorClassName,
  groupClassName,
  groupLabelClassName,
  optionClassName,
  optionTextClassName,
  descriptionClassName,
  sheetRootClassName,
  scrimClassName,
  sheetClassName,
  testID,
  onFocus,
  onBlur,
}: HozoSelectProps) {
  const [own, setOwn] = useState(defaultValue)
  const [open, setOpen] = useState(defaultOpen)
  const value = controlled ?? own
  const chosen = flatOptions(entries).find((option) => option.value === value)
  const shown = chosen?.label ?? placeholder ?? ''

  const choose = (option: HozoSelectOption) => {
    setOpen(false)
    if (option.value === value) return
    if (controlled === undefined) setOwn(option.value)
    onValueChange?.(option.value)
  }
  const field = (interaction: InteractionState) =>
    splitTextStyle(
      hozoClasses(className, {
        ...interaction,
        disabled: Boolean(disabled),
        'aria-invalid': Boolean(invalid),
      }),
    )
  const look = (option: HozoSelectOption, interaction: InteractionState) =>
    splitTextStyle(
      hozoClasses(optionClassName, {
        ...interaction,
        disabled: Boolean(option.disabled),
        'aria-selected': option.value === value,
        'aria-disabled': Boolean(option.disabled),
      }),
    )

  const row = (option: HozoSelectOption) => (
    <Pressable
      key={option.value}
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityHint={option.description}
      accessibilityState={{ checked: option.value === value, disabled: option.disabled }}
      disabled={option.disabled}
      style={(interaction) => look(option, interaction)[0]}
      onPress={() => choose(option)}
    >
      {(interaction) => {
        const text = look(option, interaction)[1]
        return (
          <>
            {option.icon === undefined ? null : (
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {hozoTextChildren(option.icon, text)}
              </View>
            )}
            <View style={hozoClasses(optionTextClassName)}>
              <Text style={text}>{option.label}</Text>
              {option.description === undefined ? null : (
                <Text style={hozoClasses(descriptionClassName)}>{option.description}</Text>
              )}
            </View>
          </>
        )
      }}
    </Pressable>
  )

  return (
    <>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={accessibilityLabel}
        accessibilityLabelledBy={accessibilityLabelledBy}
        accessibilityHint={accessibilityHint}
        accessibilityValue={{ text: shown }}
        accessibilityState={{ disabled: Boolean(disabled), expanded: open }}
        nativeID={nativeID}
        disabled={disabled}
        testID={testID}
        style={(interaction) => field(interaction)[0]}
        onPress={() => setOpen(true)}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        {(interaction) => (
          <>
            <Text
              style={[
                field(interaction)[1],
                hozoClasses(chosen ? valueClassName : placeholderClassName),
              ]}
            >
              {shown}
            </Text>
            {indicatorClassName === undefined ? null : (
              <View
                accessible={false}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                pointerEvents="none"
                style={hozoClasses(indicatorClassName)}
              />
            )}
          </>
        )}
      </Pressable>
      <HozoBottomSheet
        open={open}
        onClose={() => setOpen(false)}
        accessibilityLabel={accessibilityLabel}
        className={sheetRootClassName}
        scrimClassName={scrimClassName}
        sheetClassName={sheetClassName}
      >
        <ScrollView
          accessibilityRole="radiogroup"
          accessibilityLabel={accessibilityLabel}
          style={{ flexGrow: 0, flexShrink: 1 }}
        >
          {entries.map((entry) =>
            isGroup(entry) ? (
              <View key={`group-${entry.label}`} style={hozoClasses(groupClassName)}>
                <Text accessibilityRole="header" style={hozoClasses(groupLabelClassName)}>
                  {entry.label}
                </Text>
                {entry.options.map(row)}
              </View>
            ) : (
              row(entry)
            ),
          )}
        </ScrollView>
      </HozoBottomSheet>
    </>
  )
}

export {
  HozoSelect as Select,
  type HozoSelectGroup as SelectGroup,
  type HozoSelectOption as SelectOption,
  type HozoSelectProps as SelectProps,
}
