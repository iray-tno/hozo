// Selective native controls adapter for iOS backed by `@expo/ui/swift-ui`
// (`@expo/ui@58.2.1` contracts, #2529 Track A-2).

import {
  BottomSheet,
  Button,
  DatePicker,
  Group,
  Host,
  Menu,
  Picker,
  RNHostView,
  Slider,
  Text,
  Toggle,
} from '@expo/ui/swift-ui'
import {
  accessibilityLabel as a11yLabel,
  accessibilityValue as a11yValue,
  buttonStyle,
  datePickerStyle,
  disabled as disabledMod,
  interactiveDismissDisabled,
  labelsHidden,
  menuIndicator,
  menuStyle,
  pickerStyle,
  presentationDetents,
  presentationDragIndicator,
  tag,
  toggleStyle,
  type ViewModifier,
} from '@expo/ui/swift-ui/modifiers'
import type {
  HozoNativeBottomSheetProps,
  HozoNativeControls,
  HozoNativeDatePickerProps,
  HozoNativeMenuProps,
  HozoNativeSelectProps,
  HozoNativeSliderProps,
  HozoNativeSwitchProps,
} from '@hozo/behaviors'
import { type ReactElement, useRef } from 'react'
import { View } from 'react-native'
import {
  calendarDateToJsDate,
  jsDateToCalendarDate,
  toSwiftPresentationDetent,
} from './date-utils.ts'

export interface ExpoUiIosControlsOptions {
  /**
   * How `DatePicker` renders on iOS:
   * - `'modal'` (default): preserves Hozo's styled, Decision-005 trigger button
   *   and `null` placeholder, opening Apple's graphical SwiftUI `DatePicker`
   *   inside a native iOS `BottomSheet`.
   * - `'inline'`: renders SwiftUI's compact `DatePicker` pill directly when a
   *   date value is present (falls back to `'modal'` when `value === null`
   *   because SwiftUI `DatePicker` has no empty placeholder state).
   */
  readonly datePickerMode?: 'modal' | 'inline'
}

function SwiftSliderControl(props: HozoNativeSliderProps) {
  const latestRef = useRef(props.value)
  latestRef.current = props.value

  const modifiers: ViewModifier[] = []
  if (props.disabled) modifiers.push(disabledMod(true))
  if (props.accessibilityLabel) modifiers.push(a11yLabel(props.accessibilityLabel))
  if (props.valueText) modifiers.push(a11yValue(props.valueText(props.value)))

  return (
    <Host matchContents={{ vertical: true }}>
      <Slider
        value={props.value}
        min={props.min}
        max={props.max}
        step={props.step}
        onValueChange={(next) => {
          latestRef.current = next
          props.onValueChange(next)
        }}
        onEditingChanged={(editing) => {
          if (!editing) props.onValueCommit?.(latestRef.current)
        }}
        modifiers={modifiers.length > 0 ? modifiers : undefined}
      />
    </Host>
  )
}

function renderIosSwitch(props: HozoNativeSwitchProps) {
  // Custom non-string JSX children cannot be folded into a single SwiftUI
  // Toggle accessibility label; fall back cleanly to Hozo's accessible RN switch.
  if (props.children !== undefined && props.label === undefined) {
    return null
  }
  const modifiers: ViewModifier[] = [toggleStyle('switch')]
  if (props.disabled) modifiers.push(disabledMod(true))
  if (props.accessibilityLabel) modifiers.push(a11yLabel(props.accessibilityLabel))
  if (props.label === undefined) modifiers.push(labelsHidden())

  return (
    <Host matchContents>
      <Toggle
        isOn={props.checked}
        label={props.label}
        onIsOnChange={props.onCheckedChange}
        modifiers={modifiers}
      />
    </Host>
  )
}

function renderIosSlider(props: HozoNativeSliderProps) {
  // SwiftUI Slider is horizontal-only; decline vertical sliders so Hozo falls
  // back to its accessible vertical React Native slider.
  if (props.orientation === 'vertical') return null
  return <SwiftSliderControl {...props} />
}

function renderIosDatePicker(props: HozoNativeDatePickerProps, mode: 'modal' | 'inline') {
  if (props.hasCustomDayRenderer) return null

  const range =
    props.min || props.max
      ? {
          start: props.min ? calendarDateToJsDate(props.min) : undefined,
          end: props.max ? calendarDateToJsDate(props.max) : undefined,
        }
      : undefined
  const fallbackDate = props.today ?? { year: 2026, month: 9, day: 24 }
  const selection = calendarDateToJsDate(props.value ?? fallbackDate)

  if (mode === 'inline' && props.value !== null) {
    const modifiers: ViewModifier[] = [datePickerStyle('compact')]
    if (props.disabled) modifiers.push(disabledMod(true))
    if (props.accessibilityLabel) modifiers.push(a11yLabel(props.accessibilityLabel))
    return (
      <Host matchContents>
        <DatePicker
          title={props.accessibilityLabel ?? props.dialogLabel}
          selection={selection}
          range={range}
          displayedComponents={['date']}
          onDateChange={(date) => props.onChange(jsDateToCalendarDate(date))}
          modifiers={modifiers}
        />
      </Host>
    )
  }

  const pickerMods: ViewModifier[] = [datePickerStyle('graphical')]
  if (props.disabled) pickerMods.push(disabledMod(true))
  if (props.accessibilityLabel) pickerMods.push(a11yLabel(props.accessibilityLabel))

  return (
    <View>
      {props.renderTrigger()}
      <Host matchContents>
        <BottomSheet
          isPresented={props.open}
          onIsPresentedChange={props.onOpenChange}
          fitToContents
        >
          <DatePicker
            title={props.dialogLabel}
            selection={selection}
            range={range}
            displayedComponents={['date']}
            onDateChange={(date) => {
              props.onChange(jsDateToCalendarDate(date))
              props.onOpenChange(false)
            }}
            modifiers={pickerMods}
          />
        </BottomSheet>
      </Host>
    </View>
  )
}

function renderIosBottomSheet(props: HozoNativeBottomSheetProps) {
  const groupMods: ViewModifier[] = [
    presentationDetents(props.detents.map(toSwiftPresentationDetent)),
    presentationDragIndicator('visible'),
  ]
  if (props.dismissBelow === 0) groupMods.push(interactiveDismissDisabled(true))
  if (props.accessibilityLabel) groupMods.push(a11yLabel(props.accessibilityLabel))

  return (
    <Host matchContents testID={props.testID}>
      <BottomSheet
        isPresented={props.open}
        onIsPresentedChange={(presented) => {
          if (!presented) props.onClose?.()
        }}
      >
        <Group modifiers={groupMods}>
          <RNHostView matchContents>
            <View>{props.children}</View>
          </RNHostView>
        </Group>
      </BottomSheet>
    </Host>
  )
}

function renderIosMenu(props: HozoNativeMenuProps) {
  const hasStringTrigger = props.triggerLabel !== undefined
  const modifiers: ViewModifier[] = hasStringTrigger
    ? []
    : [menuStyle('button'), buttonStyle('plain'), menuIndicator('hidden')]
  if (props.accessibilityLabel) modifiers.push(a11yLabel(props.accessibilityLabel))

  const label = hasStringTrigger ? (
    props.triggerLabel
  ) : (
    <RNHostView matchContents>{props.renderTrigger() as ReactElement}</RNHostView>
  )

  return (
    <Host matchContents>
      <Menu label={label} modifiers={modifiers.length > 0 ? modifiers : undefined}>
        {props.items.map((item, index) => (
          <Button
            // biome-ignore lint/suspicious/noArrayIndexKey: HozoMenu identifies items by index
            key={`ios-menu-item-${index}`}
            label={item.label}
            onPress={item.onSelect}
            modifiers={item.disabled ? [disabledMod(true)] : undefined}
          />
        ))}
      </Menu>
    </Host>
  )
}

function renderIosNativeSelect(props: HozoNativeSelectProps) {
  const modifiers: ViewModifier[] = [pickerStyle('menu')]
  if (props.disabled) modifiers.push(disabledMod(true))
  if (props.accessibilityLabel) modifiers.push(a11yLabel(props.accessibilityLabel))

  return (
    <Host matchContents testID={props.testID}>
      <Picker
        label={props.accessibilityLabel ?? props.displayValue}
        selection={props.value}
        onSelectionChange={(next) => {
          if (typeof next === 'string') props.onValueChange(next)
        }}
        modifiers={modifiers}
      >
        {props.placeholder !== undefined ? (
          <Text modifiers={[tag('')]}>{props.placeholder}</Text>
        ) : null}
        {props.options.map((opt) => (
          <Text
            key={opt.value}
            modifiers={opt.disabled ? [tag(opt.value), disabledMod(true)] : [tag(opt.value)]}
          >
            {opt.label}
          </Text>
        ))}
      </Picker>
    </Host>
  )
}

/**
 * Builds an opt-in `HozoNativeControls` adapter backed by `@expo/ui/swift-ui`
 * (`@expo/ui@58.2.1`) for iOS.
 */
export function createExpoUiIosControls(
  options: ExpoUiIosControlsOptions = {},
): HozoNativeControls {
  const mode = options.datePickerMode ?? 'modal'
  return {
    switch: renderIosSwitch,
    slider: renderIosSlider,
    datePicker: (props) => renderIosDatePicker(props, mode),
    bottomSheet: renderIosBottomSheet,
    menu: renderIosMenu,
    nativeSelect: renderIosNativeSelect,
  }
}
