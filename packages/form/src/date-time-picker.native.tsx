import { useHozoI18n, useHozoMessage } from '@hozo/behaviors'
import { type ReactNode, useCallback, useState } from 'react'
import {
  Modal,
  Pressable,
  type StyleProp,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'

import { HozoCalendar, type HozoCalendarDay } from './calendar.native.tsx'
import {
  type CalendarDate,
  type CalendarMonth,
  todayLocal,
  type Weekday,
} from './calendar-rules.ts'
import { resolveDatePickerFrame } from './date-picker-frame.native.ts'
import { dateTimeLabel } from './date-time-format.ts'
import {
  type CalendarDateTime,
  clampDateTime,
  dateBounds,
  dateOf,
  mergeDateTime,
  timeBoundsOn,
  timeOf,
  withTime,
} from './date-time-rules.ts'
import type {
  CalendarDayClassFacts,
  FormButtonClassFacts,
  PickerButtonClassFacts,
} from './owner-facts.native.ts'
import { PickerButton } from './picker-button.native.tsx'
import { HozoTimePicker } from './time-picker.native.tsx'
import type { CalendarTime } from './time-rules.ts'

/**
 * Everything the time half needs, worked out from the date half.
 *
 * Handed to `children` so that a caller who wants a `Listbox` of slots, or a
 * `TimePicker` with a fifteen-minute step, writes that control themselves
 * without `DateTimePicker` having to forward the props of either.
 */
export interface HozoDateTimeHalf {
  /** `null` until a value exists, which is what an empty field shows. */
  value: CalendarTime | null
  onChange: (time: CalendarTime) => void
  /** The bound that applies *on the chosen day*; see `timeBoundsOn`. */
  min?: CalendarTime
  max?: CalendarTime
  locale?: string
  hour12?: boolean
  disabled?: boolean
}

export interface HozoDateTimePickerProps {
  /**
   * Tailwind classes, the same prop the Web half takes.
   *
   * Each owner resolves through the existing project candidate map with its
   * own facts. Wrapper/dialog text reaches owned labels below their own styles;
   * custom day/clock layouts remain caller-owned. Calendar slots are forwarded.
   */
  className?: string
  triggerClassName?: string
  dialogClassName?: string
  calendarClassName?: string
  dayClassName?: string
  /** Forwarded to Calendar, which resolves each slot with its own owner facts. */
  headerClassName?: string
  gridClassName?: string
  monthButtonClassName?: string
  doneClassName?: string
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoDateTimePickerStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared trigger class contribution (RFC 010). */
  hozoTriggerStyle?: (state: PickerButtonClassFacts) => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared dialog class contribution (RFC 010). */
  hozoDialogStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared calendar root class contribution (RFC 010). */
  hozoCalendarStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared calendar header class contribution (RFC 010). */
  hozoHeaderStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared calendar grid class contribution (RFC 010). */
  hozoGridStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared calendar month button class contribution (RFC 010). */
  hozoMonthButtonStyle?: (state: FormButtonClassFacts) => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared calendar day cell class contribution (RFC 010). */
  hozoDayStyle?: (state: CalendarDayClassFacts) => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared done button class contribution (RFC 010). */
  hozoDoneStyle?: (state: PickerButtonClassFacts) => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  triggerStyle?: StyleProp<ViewStyle>
  triggerTextStyle?: StyleProp<TextStyle>
  dialogStyle?: StyleProp<ViewStyle>
  doneStyle?: StyleProp<ViewStyle>
  doneTextStyle?: StyleProp<TextStyle>
  value?: CalendarDateTime | null
  onChange?: (value: CalendarDateTime) => void
  /** Open when it mounts. Uncontrolled after that, like `defaultMonth`. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  defaultMonth?: CalendarMonth
  /** The month the grid shows, when the caller wants to own it. */
  month?: CalendarMonth
  onMonthChange?: (month: CalendarMonth) => void
  /** Whole values, so a bound can name a time on a day rather than a day. */
  min?: CalendarDateTime
  max?: CalendarDateTime
  /** A BCP 47 tag for the month, weekday, day and hour names. */
  locale?: string
  /** Overrides what the locale implies; see `usesTwelveHour`. */
  hour12?: boolean
  firstDayOfWeek?: Weekday
  /** Which day the grid marks as today. A prop so a test can pin it. */
  today?: CalendarDate
  weeks?: number
  disabled?: boolean
  /**
   * How the value reads on the button, and therefore how it is spoken.
   *
   * Defaults to `dateTimeLabel`, the long form. A short one is a design
   * decision and a spoken accessible name is not, which is why the default is
   * the same text for both. It is spoken as the button's name when no
   * `accessibilityLabel` was given and as its `accessibilityValue` when one
   * was; see the comment at that prop.
   */
  formatValue?: (value: CalendarDateTime, locale?: string) => string
  /** What the button says before a value is chosen. By default "Select a date and time", or the project's translation of it. */
  placeholder?: string
  dialogLabel?: string
  doneLabel?: string
  previousMonthLabel?: string
  nextMonthLabel?: string
  /** What the Calendar's two month buttons draw; see `Calendar`. */
  previousMonthIcon?: ReactNode
  nextMonthIcon?: ReactNode
  /** Drawn before the button's text, and hidden from readers. None by default. */
  icon?: ReactNode
  /** The word that marks today on Native; see `Calendar`. */
  todayLabel?: string
  /** Names the button when the caller wants something other than its text. */
  accessibilityLabel?: string
  renderDay?: (day: HozoCalendarDay) => ReactNode
  /**
   * The time half. A `TimePicker` when it is left out.
   *
   * A render prop rather than a cloned element. #148 records why the time
   * half is the caller's choice -- a spinbutton expresses a continuum and a
   * list expresses a set with holes in it -- and injecting props into
   * whatever element was passed would quietly overwrite the ones the caller
   * wrote, and could not reach a `Listbox` at all, whose value is an option
   * rather than a `CalendarTime`.
   */
  children?: (time: HozoDateTimeHalf) => ReactNode
}

/** Where the clock starts on a day with no lower bound of its own. */
const MIDNIGHT: CalendarTime = { hour: 0, minute: 0 }

/**
 * A button that opens a `Calendar` and a clock in one modal.
 *
 * `Modal` rather than an anchored panel, for the reason `DatePicker`'s Native
 * half gives: React Native's own `Modal` is what takes over the window, sends
 * Android's back button to `onRequestClose`, and lets
 * `accessibilityViewIsModal` tell VoiceOver to stop offering what is behind
 * it. There is no focus trap and none is owed -- there is no tab order here
 * to trap.
 *
 * Done is a real control on this side too. A modal that dismissed itself when
 * a day was pressed would close before the clock had been touched, and the
 * back button is not a discoverable way to say "that will do".
 */
export function HozoDateTimePicker({
  className,
  dialogClassName,
  style,
  triggerClassName,
  triggerStyle,
  triggerTextStyle,
  dialogStyle,
  doneClassName,
  doneStyle,
  doneTextStyle,
  calendarClassName,
  headerClassName,
  gridClassName,
  monthButtonClassName,
  dayClassName,
  hozoDateTimePickerStyle,
  hozoTriggerStyle,
  hozoDialogStyle,
  hozoCalendarStyle,
  hozoHeaderStyle,
  hozoGridStyle,
  hozoMonthButtonStyle,
  hozoDayStyle,
  hozoDoneStyle,
  value,
  onChange,
  defaultOpen = false,
  onOpenChange,
  defaultMonth,
  month,
  onMonthChange,
  min,
  max,
  locale: localeProp,
  hour12,
  firstDayOfWeek,
  today,
  weeks,
  disabled,
  formatValue,
  placeholder: placeholderProp,
  dialogLabel: dialogLabelProp,
  doneLabel: doneLabelProp,
  previousMonthLabel,
  nextMonthLabel,
  previousMonthIcon,
  nextMonthIcon,
  icon,
  todayLabel,
  accessibilityLabel,
  renderDay,
  children,
}: HozoDateTimePickerProps) {
  if (hozoDateTimePickerStyle && className !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume className')
  if (hozoTriggerStyle && triggerClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume triggerClassName')
  if (hozoDialogStyle && dialogClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume dialogClassName')
  if (hozoCalendarStyle && calendarClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume calendarClassName')
  if (hozoHeaderStyle && headerClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume headerClassName')
  if (hozoGridStyle && gridClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume gridClassName')
  if (hozoMonthButtonStyle && monthButtonClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume monthButtonClassName')
  if (hozoDayStyle && dayClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume dayClassName')
  if (hozoDoneStyle && doneClassName !== undefined)
    throw new Error('Prepared DateTimePicker styles must consume doneClassName')
  // A string from the prop, then the project's i18n, then English;
  // `locale` the same way (decision 008).
  const message = useHozoMessage()
  const hozoI18n = useHozoI18n()
  const locale = localeProp ?? hozoI18n.locale
  const dialogLabel = message('hozo.dateTimePicker.dialog', {}, dialogLabelProp)
  const placeholder = message('hozo.dateTimePicker.placeholder', {}, placeholderProp)
  const doneLabel = message('hozo.dateTimePicker.done', {}, doneLabelProp)
  const [open, setOpen] = useState(defaultOpen)

  /**
   * The day the clock attaches to, whether or not a value exists yet.
   *
   * Seeded from the value, then from the lower bound, then from today -- the
   * order `TimePicker` starts an unset field on, and for its reason: a step
   * has to land somewhere, and the lowest allowed point is the one place that
   * cannot be outside the bounds.
   */
  const [ownDay, setOwnDay] = useState<CalendarDate>(() => {
    if (value) return dateOf(value)
    return min ? dateOf(min) : todayLocal()
  })
  const day = value ? dateOf(value) : ownDay

  const change = useCallback(
    (next: boolean) => {
      setOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  const bounds = { min, max }
  const clock = timeBoundsOn(day, bounds)

  const chooseDay = (date: CalendarDate) => {
    setOwnDay(date)
    // Whatever time is showing, moved onto the new day, and raised into that
    // day's window when it lands below it.
    const whole = value ? { ...value, ...date } : mergeDateTime(date, clock.min ?? MIDNIGHT)
    onChange?.(clampDateTime(whole, bounds))
  }

  const chooseTime = (time: CalendarTime) => {
    const whole = value ? withTime(value, time) : mergeDateTime(day, time)
    onChange?.(clampDateTime(whole, bounds))
  }

  const half: HozoDateTimeHalf = {
    value: value ? timeOf(value) : null,
    onChange: chooseTime,
    ...clock,
    locale,
    hour12,
    disabled,
  }

  const text = value
    ? (formatValue?.(value, locale) ?? dateTimeLabel(value, locale, { hour12 }))
    : placeholder

  const frame = resolveDatePickerFrame({
    className,
    hozoRootStyle: hozoDateTimePickerStyle,
    style,
    dialogClassName,
    hozoDialogStyle,
    dialogStyle,
    open,
  })
  return (
    <View style={frame.box}>
      <PickerButton
        accessibilityLabel={accessibilityLabel}
        // The chosen value, so a reader hears it and not only what the field is
        // for.
        //
        // Only when a name was given, and that is the whole of the bug. iOS
        // collapses the children of an accessible `Pressable`, so the `Text`
        // below is not in the accessibility tree: with `accessibilityLabel` set
        // the button's name is that label and the date is nowhere at all. A
        // VoiceOver user heard "Departure, button" and could not hear which date
        // was selected -- found on the first iOS reading of this screen, in the
        // tree printed by `AccessibilityTreeTests`.
        //
        // Android hid it. `TalkBack` reads the label and then the `Text` as the
        // button's contents, so the same markup announced the value there, and
        // the Android dump lists the date among the nodes that are *drawn and
        // undescribed* -- which is exactly the state that works on one platform
        // and disappears on the other.
        //
        // Left undefined when no label was given, because then the name already
        // *is* this text: `BaseViewManager` would join it to itself and iOS
        // would say it twice.
        accessibilityValue={accessibilityLabel ? { text } : undefined}
        expanded={open}
        icon={icon}
        disabled={disabled}
        style={triggerStyle}
        textStyle={triggerTextStyle}
        inheritedTextStyle={frame.text}
        className={triggerClassName}
        hozoButtonStyle={hozoTriggerStyle}
        onPress={() => change(true)}
      >
        {text}
      </PickerButton>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => change(false)}>
        {/*
          Hidden from the accessibility tree rather than merely transparent.
          A backdrop that a screen reader can reach is a large unlabelled
          element between the user and the grid they opened.
        */}
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flex: 1 }}
          onPress={() => change(false)}
        />
        <View
          accessibilityViewIsModal
          accessibilityRole="none"
          accessibilityLabel={dialogLabel}
          style={frame.dialogBox}
        >
          <HozoCalendar
            hozoInheritedTextStyle={frame.contentText}
            className={calendarClassName}
            headerClassName={headerClassName}
            gridClassName={gridClassName}
            monthButtonClassName={monthButtonClassName}
            dayClassName={dayClassName}
            hozoCalendarStyle={hozoCalendarStyle}
            hozoHeaderStyle={hozoHeaderStyle}
            hozoGridStyle={hozoGridStyle}
            hozoMonthButtonStyle={hozoMonthButtonStyle}
            hozoDayStyle={hozoDayStyle}
            value={value ? dateOf(value) : null}
            onChange={chooseDay}
            defaultMonth={defaultMonth}
            month={month}
            onMonthChange={onMonthChange}
            {...dateBounds(bounds)}
            locale={locale}
            firstDayOfWeek={firstDayOfWeek}
            today={today}
            weeks={weeks}
            previousMonthLabel={previousMonthLabel}
            nextMonthLabel={nextMonthLabel}
            previousMonthIcon={previousMonthIcon}
            nextMonthIcon={nextMonthIcon}
            todayLabel={todayLabel}
            renderDay={renderDay}
          />
          {children ? (
            children(half)
          ) : (
            <HozoTimePicker {...half} hozoInheritedTextStyle={frame.contentText} />
          )}
          <PickerButton
            className={doneClassName}
            hozoButtonStyle={hozoDoneStyle}
            style={doneStyle}
            textStyle={doneTextStyle}
            inheritedTextStyle={frame.contentText}
            onPress={() => change(false)}
          >
            {doneLabel}
          </PickerButton>
        </View>
      </Modal>
    </View>
  )
}

export {
  type HozoDateTimeHalf as DateTimeHalf,
  HozoDateTimePicker as DateTimePicker,
  type HozoDateTimePickerProps as DateTimePickerProps,
}
