// Selective native controls adapter for Android backed by
// `@expo/ui/jetpack-compose` (`@expo/ui@58.2.1` contracts, #2529 Track A-2).

import {
  Box,
  DatePickerDialog,
  DropdownMenu,
  DropdownMenuItem,
  ExposedDropdownMenu,
  ExposedDropdownMenuBox,
  Host,
  ModalBottomSheet,
  RNHostView,
  Row,
  Slider,
  Switch,
  Text,
  VerticalSlider,
} from '@expo/ui/jetpack-compose'
import {
  type ModifierConfig,
  menuAnchor,
  semantics,
  testID as testIDMod,
  toggleable,
} from '@expo/ui/jetpack-compose/modifiers'
import type {
  HozoNativeBottomSheetProps,
  HozoNativeControls,
  HozoNativeDatePickerProps,
  HozoNativeMenuProps,
  HozoNativeSelectProps,
  HozoNativeSliderProps,
  HozoNativeSwitchProps,
} from '@hozo/behaviors'
import { Fragment, type ReactElement, useRef } from 'react'
import { View } from 'react-native'
import {
  calendarDateToIsoDate,
  calendarDateToJsDate,
  computeComposeSliderSteps,
  hasCustomComposeDetents,
  jsDateToCalendarDate,
} from './date-utils.ts'

export interface ExpoUiAndroidControlsOptions {
  /**
   * When `true` (default), `Slider` declines rendering via Material 3 when a
   * custom `valueText` formatter is supplied, because `@expo/ui/jetpack-compose`'s
   * `semantics()` modifier exposes only `contentDescription` (no `stateDescription`),
   * which would drop custom spoken units (e.g. `"50°C"`) for TalkBack users.
   */
  readonly strictSliderAccessibility?: boolean
  /**
   * When `true`, `BottomSheet` declines rendering via Material 3 `ModalBottomSheet`
   * if `detents` includes intermediate fractions outside Compose's two-stop
   * partial (~50%) / full model. Defaults to `false`.
   */
  readonly strictSheetDetents?: boolean
}

function ComposeSliderControl(props: HozoNativeSliderProps) {
  const latestRef = useRef(props.value)
  latestRef.current = props.value

  const steps = computeComposeSliderSteps(props.min, props.max, props.step)
  const modifiers = props.accessibilityLabel
    ? [semantics({ contentDescription: props.accessibilityLabel })]
    : undefined

  const common = {
    value: props.value,
    min: props.min,
    max: props.max,
    steps,
    enabled: !props.disabled,
    modifiers,
    onValueChange: (next: number) => {
      latestRef.current = next
      props.onValueChange(next)
    },
    onValueChangeFinished: () => {
      props.onValueCommit?.(latestRef.current)
    },
  }

  return (
    <Host
      matchContents={props.orientation === 'vertical' ? { horizontal: true } : { vertical: true }}
    >
      {props.orientation === 'vertical' ? <VerticalSlider {...common} /> : <Slider {...common} />}
    </Host>
  )
}

function renderAndroidSwitch(props: HozoNativeSwitchProps) {
  if (props.children !== undefined && props.label === undefined) {
    return null
  }
  const desc = props.accessibilityLabel
  if (props.label === undefined) {
    return (
      <Host matchContents>
        <Switch
          value={props.checked}
          enabled={!props.disabled}
          onCheckedChange={props.onCheckedChange}
          modifiers={desc ? [semantics({ contentDescription: desc })] : undefined}
        />
      </Host>
    )
  }

  // Follow `@expo/ui/jetpack-compose` Switch docs: omit `onCheckedChange` on
  // the inner Switch and place `toggleable(..., { role: 'switch' })` on the
  // enclosing Row so TalkBack focuses a single labelled switch node.
  const rowMods: ModifierConfig[] = [
    toggleable(props.checked, () => props.onCheckedChange(!props.checked), {
      role: 'switch',
      enabled: !props.disabled,
    }),
  ]
  if (desc) rowMods.push(semantics({ contentDescription: desc }))

  return (
    <Host matchContents>
      <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 12 }} modifiers={rowMods}>
        <Switch value={props.checked} enabled={!props.disabled} />
        <Text>{props.label}</Text>
      </Row>
    </Host>
  )
}

function renderAndroidSlider(props: HozoNativeSliderProps, strictA11y: boolean) {
  if (strictA11y && props.valueText) return null
  return <ComposeSliderControl {...props} />
}

function renderAndroidDatePicker(props: HozoNativeDatePickerProps) {
  if (props.hasCustomDayRenderer) return null

  const selectableDates =
    props.min || props.max
      ? {
          start: props.min ? calendarDateToJsDate(props.min) : undefined,
          end: props.max ? calendarDateToJsDate(props.max) : undefined,
        }
      : undefined

  return (
    <View>
      {props.renderTrigger()}
      {props.open ? (
        <Host matchContents>
          <DatePickerDialog
            initialDate={props.value ? calendarDateToIsoDate(props.value) : null}
            selectableDates={selectableDates}
            onDateSelected={(date) => {
              props.onChange(jsDateToCalendarDate(date))
              props.onOpenChange(false)
            }}
            onDismissRequest={() => props.onOpenChange(false)}
          />
        </Host>
      ) : null}
    </View>
  )
}

function renderAndroidBottomSheet(props: HozoNativeBottomSheetProps, strictDetents: boolean) {
  if (strictDetents && hasCustomComposeDetents(props.detents)) {
    return null
  }
  // Return an empty Fragment (not `null`) while closed so HozoBottomSheet does
  // not fall back to mounting an idle React Native Modal.
  if (!props.open) return <Fragment />

  const skipPartiallyExpanded = props.detents.length === 1 && (props.detents[0] ?? 1) >= 0.9
  const initialFullyExpanded = props.defaultDetent >= 0.9
  const allowDismiss = props.dismissBelow !== 0
  const sheetMods: ModifierConfig[] = []
  if (props.accessibilityLabel) {
    sheetMods.push(semantics({ contentDescription: props.accessibilityLabel }))
  }
  if (props.testID) sheetMods.push(testIDMod(props.testID))

  return (
    <Host matchContents>
      <ModalBottomSheet
        onDismissRequest={() => props.onClose?.()}
        skipPartiallyExpanded={skipPartiallyExpanded}
        initialFullyExpanded={initialFullyExpanded}
        showDragHandle
        properties={{
          shouldDismissOnBackPress: allowDismiss,
          shouldDismissOnClickOutside: allowDismiss,
        }}
        modifiers={sheetMods.length > 0 ? sheetMods : undefined}
      >
        <RNHostView matchContents>
          <View>{props.children}</View>
        </RNHostView>
      </ModalBottomSheet>
    </Host>
  )
}

function renderAndroidMenu(props: HozoNativeMenuProps) {
  const mods = props.accessibilityLabel
    ? [semantics({ contentDescription: props.accessibilityLabel })]
    : undefined

  return (
    <Host matchContents>
      <DropdownMenu
        expanded={props.open}
        onDismissRequest={() => props.onOpenChange(false)}
        modifiers={mods}
      >
        <DropdownMenu.Trigger>
          <RNHostView matchContents>{props.renderTrigger() as ReactElement}</RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {props.items.map((item, index) => (
            <DropdownMenuItem
              // biome-ignore lint/suspicious/noArrayIndexKey: HozoMenu identifies items by index
              key={`android-menu-item-${index}`}
              enabled={!item.disabled}
              onClick={() => {
                item.onSelect?.()
                props.onOpenChange(false)
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{item.label}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  )
}

function renderAndroidNativeSelect(props: HozoNativeSelectProps) {
  const mods: ModifierConfig[] = []
  if (props.accessibilityLabel) {
    mods.push(semantics({ contentDescription: props.accessibilityLabel }))
  }
  if (props.testID) mods.push(testIDMod(props.testID))

  return (
    <Host matchContents>
      <ExposedDropdownMenuBox
        expanded={props.open}
        onExpandedChange={props.onOpenChange}
        modifiers={mods.length > 0 ? mods : undefined}
      >
        <Box modifiers={[menuAnchor('primaryNotEditable', !props.disabled)]}>
          <RNHostView matchContents>{props.renderTrigger() as ReactElement}</RNHostView>
        </Box>
        <ExposedDropdownMenu
          expanded={props.open}
          onDismissRequest={() => props.onOpenChange(false)}
        >
          {props.placeholder !== undefined ? (
            <DropdownMenuItem
              onClick={() => {
                props.onValueChange('')
                props.onOpenChange(false)
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{props.placeholder}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ) : null}
          {props.options.map((opt) => (
            <DropdownMenuItem
              key={opt.value}
              enabled={!opt.disabled}
              onClick={() => {
                props.onValueChange(opt.value)
                props.onOpenChange(false)
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{opt.label}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </ExposedDropdownMenu>
      </ExposedDropdownMenuBox>
    </Host>
  )
}

/**
 * Builds an opt-in `HozoNativeControls` adapter backed by
 * `@expo/ui/jetpack-compose` (`@expo/ui@58.2.1`) for Android.
 */
export function createExpoUiAndroidControls(
  options: ExpoUiAndroidControlsOptions = {},
): HozoNativeControls {
  const strictA11y = options.strictSliderAccessibility ?? true
  const strictDetents = options.strictSheetDetents ?? false
  return {
    switch: renderAndroidSwitch,
    slider: (props) => renderAndroidSlider(props, strictA11y),
    datePicker: renderAndroidDatePicker,
    bottomSheet: (props) => renderAndroidBottomSheet(props, strictDetents),
    menu: renderAndroidMenu,
    nativeSelect: renderAndroidNativeSelect,
  }
}
