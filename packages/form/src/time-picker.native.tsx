import { useHozoI18n, useHozoMessage } from '@hozo/behaviors'
import { usePressableInteraction } from '@hozo/behaviors/pressable-interaction'
import { hozoSplitTextStyle } from '@hozo/engine'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  Platform,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'

import { nonControlClassFacts } from './class-facts.native.ts'
import {
  type PickerButtonClassFacts,
  type TimeValueClassFacts,
  timeValueClassConstants,
} from './owner-facts.native.ts'
import { PickerButton } from './picker-button.native.tsx'
import { hourLabel, minuteLabel, timeLabel, usesTwelveHour } from './time-format.ts'
import {
  addHours,
  addMinutes,
  type CalendarTime,
  isWithinTime,
  twelveHour,
  withPeriod,
} from './time-rules.ts'

export interface HozoTimePickerProps {
  /**
   * Tailwind classes, the same prop the Web half takes.
   *
   * Group/field classes resolve through the project candidate map with
   * non-control facts. Their text reaches owned labels below each child's
   * own declarations. Value and period resolve with their own interaction
   * and form/ARIA facts. Steps also supply their own direction predicates.
   */
  className?: string
  fieldClassName?: string
  /**
   * On the adjustable value box, distinct from its containing field group.
   *
   * The prop lists stay in step: the Web half needs this one because its
   * `role="spinbutton"` is the element a pointer has to hit and it had no class
   * of its own, which `check-appearance.mjs` measured at 9 by 20 pixels. Here
   * explicit `fieldTextStyle` still takes precedence on its owned label.
   */
  valueClassName?: string
  periodClassName?: string
  /** On each step button, including its increase/decrease data predicates. */
  stepClassName?: string
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoTimePickerStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared field group class contribution (RFC 010). */
  hozoFieldStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared adjustable value class contribution (RFC 010). */
  hozoValueStyle?: (state: TimeValueClassFacts) => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared period button class contribution (RFC 010). */
  hozoPeriodStyle?: (
    state: PickerButtonClassFacts & Readonly<Record<`data-${string}`, boolean>>,
  ) => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared step button class contribution (RFC 010). */
  hozoStepStyle?: (
    state: PickerButtonClassFacts & Readonly<Record<`data-${string}`, boolean>>,
  ) => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  /** @internal Resolved picker ancestry, below this control's own text styles. */
  hozoInheritedTextStyle?: StyleProp<TextStyle>
  fieldStyle?: StyleProp<ViewStyle>
  fieldTextStyle?: StyleProp<TextStyle>
  stepStyle?: StyleProp<ViewStyle>
  value?: CalendarTime | null
  onChange?: (time: CalendarTime) => void
  /** The time the fields start on while uncontrolled. */
  defaultValue?: CalendarTime
  min?: CalendarTime
  max?: CalendarTime
  /** Minutes the minute field steps by. The hour field always steps an hour. */
  step?: number
  /** A BCP 47 tag for the digits and the period. */
  locale?: string
  /** Overrides what the locale implies; see `usesTwelveHour`. */
  hour12?: boolean
  disabled?: boolean
  /**
   * The chrome's words, because Hozo does not own a message catalogue.
   *
   * #157 leaves string extraction to `i18next` and its peers. The times
   * themselves come from `Intl` and need no dictionary.
   */
  accessibilityLabel?: string
  hourFieldLabel?: string
  minuteFieldLabel?: string
  periodFieldLabel?: string
  periodLabels?: { am: string; pm: string }
  /**
   * What the stepping controls are called.
   *
   * Both halves have arrows. The Web keeps them out of the tab order because
   * a focused field already owns Up/Down; Native keeps them reachable beside
   * the accessibility actions. Unlabelled chevrons would be two elements a
   * screen reader calls only "button".
   */
  increaseLabel?: string
  decreaseLabel?: string
  /** What the arrows draw, hidden from readers. `▲` and `▼` by default. */
  increaseIcon?: ReactNode
  decreaseIcon?: ReactNode
  /** What a field shows before anything is chosen. */
  emptyLabel?: string
}

/** Where a step starts when nothing has been chosen yet. */
const MIDNIGHT: CalendarTime = { hour: 0, minute: 0 }

/**
 * The two actions a `SeekBar` offers, which is what TalkBack turns into swipe
 * up and swipe down once the role is `adjustable`.
 *
 * A module constant rather than a fresh array per field per render: the prop
 * crosses the bridge, and two identical arrays rebuilt on every keystroke are
 * two messages that say nothing new.
 */
const INCREMENT_DECREMENT = [{ name: 'increment' }, { name: 'decrement' }] as const

/** A Web div spinbutton, not a disabled HTML button. Focus can remain when
 * aria-disabled changes. Track only delivered pointer/focus facts: there is
 * no press responder here, so active remains unassessed, not silently false.
 * A leaf keeps these visual updates out of the clock's value/format path. */
function TimePickerValue({
  label,
  text,
  spoken,
  range,
  disabled,
  className,
  hozoValueStyle,
  inheritedTextStyle,
  textStyle,
  onAdjust,
}: {
  label: string
  text: string
  spoken: string
  range: { min: number; max: number; now?: number }
  disabled: boolean
  className?: string
  hozoValueStyle?: (state: TimeValueClassFacts) => StyleProp<ViewStyle | TextStyle>
  inheritedTextStyle?: StyleProp<TextStyle>
  textStyle?: StyleProp<TextStyle>
  onAdjust: (direction: 1 | -1) => void
}) {
  const { state, handlers } = usePressableInteraction({ focusVisible: true })
  const facts = {
    ...timeValueClassConstants,
    hovered: state.hovered,
    focused: state.focused,
    focusVisible: state.focusVisible,
    'aria-disabled': disabled,
    'data-hozo-disabled': disabled,
  } satisfies TimeValueClassFacts
  const [box, ownText] = hozoSplitTextStyle(
    StyleSheet.flatten(hozoValueStyle ? hozoValueStyle(facts) : hozoClasses(className, facts)) ??
      {},
  )
  return (
    <View
      // The line this whole control turned on, and it was missing.
      //
      // A `View` is not an accessibility element unless it says so: without
      // `accessible`, the role, the label and the value below it reached
      // nobody. Measured on an API 36 emulator -- TalkBack's walk of this
      // screen was seven items, the four steppers, the period and the two
      // triggers, and the fields were on it nowhere. `android-smoke.sh`
      // listed "9" and "30" among the nodes that are *drawn and
      // undescribed*, which is what a `Text` inside an inert `View` is. So a
      // reader could press Increase Hour and had no way to hear the hour.
      accessible
      // `adjustable` rather than `spinbutton`, which was here and is not
      // what failed. Android has no spinbutton; `adjustable` is the role
      // that becomes a `SeekBar` in the node info, which is what makes
      // TalkBack offer swipe up and down -- so the value becomes reachable
      // *and* adjustable from where it is announced, instead of only from
      // two buttons beside it. The Web half's `role="spinbutton"` is the
      // same idea in the vocabulary that has one.
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      // `text` is what TalkBack reads, and it is the whole time rather than
      // this field's digits -- the Web half's `aria-valuetext`, for its
      // reason: a reader moving the hour wants to hear where that put the
      // time. `min`, `max` and `now` are underneath it so the node is a
      // range rather than a label with a number in it, which is what the
      // swipe gestures act on.
      accessibilityValue={{ ...range, text: spoken }}
      accessibilityActions={INCREMENT_DECREMENT}
      onAccessibilityAction={({ nativeEvent }) => {
        if (disabled) return
        if (nativeEvent.actionName === 'increment') onAdjust(1)
        else if (nativeEvent.actionName === 'decrement') onAdjust(-1)
      }}
      accessibilityState={{ disabled }}
      focusable={!disabled}
      onFocus={handlers.focus}
      onBlur={handlers.blur}
      onPointerEnter={handlers.hoverIn}
      onPointerLeave={handlers.hoverOut}
      onPointerDown={handlers.pointerDown}
      onKeyDown={handlers.keyDown}
      style={box as ViewStyle}
    >
      <Text style={[inheritedTextStyle, ownText as TextStyle, textStyle]}>{text}</Text>
    </View>
  )
}

/**
 * The same two fields, stepped by buttons rather than by arrow keys.
 *
 * `accessibilityRole="adjustable"` on each field, which is Android's nearest
 * thing to the Web half's `role="spinbutton"`: the node becomes a `SeekBar`,
 * so TalkBack announces it as a range and offers swipe up and swipe down
 * against `accessibilityActions`. What no role here can have is the typing --
 * there is no editable field without a `TextInput`, and a `TextInput` per
 * segment brings a keyboard up over the control it is meant to be operating.
 * So the value also moves through a pair of buttons per field, which is what
 * a phone's own pickers do and what a reader has if the gestures do not
 * arrive.
 *
 * Each field says the whole time through `accessibilityValue.text` rather
 * than its own digits, matching the Web half's `aria-valuetext`:
 * `BaseViewManager` joins the label and the value text with ", ", so TalkBack
 * reads "Hour, 9:30 AM" and the reader hears where the step landed.
 *
 * All of which was already written here and none of which was happening. The
 * fields carried the role, the label and the value and were not accessibility
 * elements at all, because a `View` is only one when it says `accessible` --
 * see the comment at that prop for what the device found.
 */
export function HozoTimePicker({
  className,
  fieldClassName,
  valueClassName,
  periodClassName,
  stepClassName,
  hozoTimePickerStyle,
  hozoFieldStyle,
  hozoValueStyle,
  hozoPeriodStyle,
  hozoStepStyle,
  hozoInheritedTextStyle,
  style,
  fieldStyle,
  fieldTextStyle,
  stepStyle,
  value,
  onChange,
  defaultValue,
  min,
  max,
  step = 1,
  locale: localeProp,
  hour12,
  disabled = false,
  accessibilityLabel,
  hourFieldLabel: hourFieldLabelProp,
  minuteFieldLabel: minuteFieldLabelProp,
  periodFieldLabel: periodFieldLabelProp,
  periodLabels = { am: 'AM', pm: 'PM' },
  increaseLabel: increaseLabelProp,
  decreaseLabel: decreaseLabelProp,
  increaseIcon = '▲',
  decreaseIcon = '▼',
  emptyLabel: emptyLabelProp,
}: HozoTimePickerProps) {
  if (hozoTimePickerStyle && className !== undefined)
    throw new Error('Prepared TimePicker styles must consume className')
  if (hozoFieldStyle && fieldClassName !== undefined)
    throw new Error('Prepared TimePicker styles must consume fieldClassName')
  if (hozoValueStyle && valueClassName !== undefined)
    throw new Error('Prepared TimePicker styles must consume valueClassName')
  if (hozoPeriodStyle && periodClassName !== undefined)
    throw new Error('Prepared TimePicker styles must consume periodClassName')
  if (hozoStepStyle && stepClassName !== undefined)
    throw new Error('Prepared TimePicker styles must consume stepClassName')
  // A string from the prop, then the project's i18n, then English;
  // `locale` the same way (decision 008).
  const message = useHozoMessage()
  const hozoI18n = useHozoI18n()
  const locale = localeProp ?? hozoI18n.locale
  const hourFieldLabel = message('hozo.timePicker.hour', {}, hourFieldLabelProp)
  const minuteFieldLabel = message('hozo.timePicker.minute', {}, minuteFieldLabelProp)
  const periodFieldLabel = message('hozo.timePicker.period', {}, periodFieldLabelProp)
  const increaseLabel = message('hozo.timePicker.increase', {}, increaseLabelProp)
  const decreaseLabel = message('hozo.timePicker.decrease', {}, decreaseLabelProp)
  const emptyLabel = message('hozo.timePicker.empty', {}, emptyLabelProp)
  const [own, setOwn] = useState<CalendarTime | null>(defaultValue ?? null)
  const controlled = value !== undefined
  const current = controlled ? value : own
  const twelve = hour12 ?? usesTwelveHour(locale)

  const from = current ?? min ?? MIDNIGHT
  const spoken = current === null ? emptyLabel : timeLabel(current, locale, { hour12: twelve })
  // TalkBack stays on the step button, not the field whose value changed.
  // Consume the request on the next commit even if a controlled parent refused
  // it. An unrelated update later must not announce a stale request (#762).
  const [requested, setRequested] = useState<CalendarTime | null>(null)
  useEffect(() => {
    if (!requested) return
    setRequested(null)
    if (current?.hour === requested.hour && current.minute === requested.minute) {
      AccessibilityInfo.announceForAccessibility(spoken)
    }
  }, [requested, current, spoken])

  const stepBy = (field: 'hour' | 'minute' | 'period', direction: 1 | -1, button = false) => {
    let next = from
    if (current !== null) {
      if (field === 'hour') next = addHours(current, direction)
      else if (field === 'minute') next = addMinutes(current, direction * Math.max(1, step))
      else next = withPeriod(current, twelveHour(current).period === 'am' ? 'pm' : 'am')
    }
    if (!isWithinTime(next, { min, max })) return
    if (
      button &&
      Platform.OS === 'android' &&
      (current?.hour !== next.hour || current.minute !== next.minute)
    )
      setRequested(next)
    if (!controlled) setOwn(next)
    onChange?.(next)
  }

  const textOf = (name: 'hour' | 'minute') => {
    if (current === null) return emptyLabel
    if (name === 'minute') return minuteLabel(current, locale)
    return hourLabel(current, locale, { hour12: twelve })
  }

  const periodText = () => {
    if (current === null) return emptyLabel
    return twelveHour(current).period === 'am' ? periodLabels.am : periodLabels.pm
  }

  /**
   * The range the swipe gestures move within.
   *
   * `now` is left out when nothing is chosen: a range with no current value is
   * what an empty field is, and inventing one -- midnight, or the minimum --
   * would announce a time the picker does not hold.
   */
  const rangeOf = (name: 'hour' | 'minute') => {
    const low = name === 'minute' ? 0 : twelve ? 1 : 0
    const high = name === 'minute' ? 59 : twelve ? 12 : 23
    if (current === null) return { max: high, min: low }
    const now =
      name === 'minute' ? current.minute : twelve ? twelveHour(current).hour : current.hour
    return { max: high, min: low, now }
  }

  const fieldName = (field: 'hour' | 'minute' | 'period'): string => {
    if (field === 'hour') return hourFieldLabel
    if (field === 'minute') return minuteFieldLabel
    return periodFieldLabel
  }

  const [rootBox, rootText] = hozoSplitTextStyle(
    StyleSheet.flatten([
      hozoTimePickerStyle ? hozoTimePickerStyle() : hozoClasses(className, nonControlClassFacts),
      hozoAuthoredStyle(style),
    ]) ?? {},
  )
  const [fieldBox, fieldText] = hozoSplitTextStyle(
    StyleSheet.flatten([
      hozoFieldStyle ? hozoFieldStyle() : hozoClasses(fieldClassName, nonControlClassFacts),
      hozoAuthoredStyle(fieldStyle),
    ]) ?? {},
  )
  // The period is a sibling of the two field groups on Web, not another
  // fieldClassName consumer. Preserve its legacy Native fieldStyle override
  // without leaking the group's class list onto that different owner.
  const [periodBox, periodTextStyle] = hozoSplitTextStyle(StyleSheet.flatten(fieldStyle) ?? {})
  const rootLabelStyle: StyleProp<TextStyle> = [hozoInheritedTextStyle, rootText as TextStyle]
  const fieldLabelStyle: StyleProp<TextStyle> = [rootLabelStyle, fieldText as TextStyle]

  const stepper = (field: 'hour' | 'minute' | 'period', direction: 1 | -1) => (
    <PickerButton
      accessibilityLabel={`${direction === 1 ? increaseLabel : decreaseLabel} ${fieldName(field)}`}
      disabled={disabled}
      className={stepClassName}
      hozoButtonStyle={hozoStepStyle}
      dataFacts={{
        'data-hozo-step': true,
        'data-hozo-step=increase': direction === 1,
        'data-hozo-step=decrease': direction === -1,
        'data-hozo-disabled': disabled,
      }}
      style={stepStyle}
      inheritedTextStyle={fieldLabelStyle}
      icon={direction === 1 ? increaseIcon : decreaseIcon}
      onPress={() => stepBy(field, direction, true)}
    />
  )

  const field = (name: 'hour' | 'minute', label: string) => (
    <View style={fieldBox as ViewStyle}>
      {stepper(name, 1)}
      <TimePickerValue
        label={label}
        text={textOf(name)}
        spoken={spoken}
        range={rangeOf(name)}
        disabled={disabled}
        className={valueClassName}
        hozoValueStyle={hozoValueStyle}
        inheritedTextStyle={fieldLabelStyle}
        textStyle={fieldTextStyle}
        onAdjust={(direction) => stepBy(name, direction)}
      />
      {/*
        The steppers stay on the walk rather than being hidden behind the
        gestures they duplicate. Whether `adjustable`'s swipes arrive at all is
        not established on this platform, and hiding the only other way to
        change the value on the strength of an untested one would trade a
        control a reader cannot hear for a control it cannot reach.
      */}
      {stepper(name, -1)}
    </View>
  )

  return (
    <View
      accessibilityRole="none"
      accessibilityLabel={accessibilityLabel}
      style={rootBox as ViewStyle}
    >
      {field('hour', hourFieldLabel)}
      {field('minute', minuteFieldLabel)}
      {twelve ? (
        <PickerButton
          accessibilityLabel={periodFieldLabel}
          accessibilityValue={{ text: spoken }}
          disabled={disabled}
          dataFacts={{ 'data-hozo-disabled': disabled }}
          className={periodClassName}
          hozoButtonStyle={hozoPeriodStyle}
          style={periodBox as ViewStyle}
          inheritedTextStyle={rootLabelStyle}
          textStyle={[periodTextStyle as TextStyle, fieldTextStyle]}
          onPress={() => stepBy('period', 1)}
        >
          {periodText()}
        </PickerButton>
      ) : null}
    </View>
  )
}

export { HozoTimePicker as TimePicker, type HozoTimePickerProps as TimePickerProps }
