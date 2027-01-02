import {
  DismissableLayer,
  FloatingPositioner,
  FocusScope,
  useHozoI18n,
  useHozoMessage,
} from '@hozo/behaviors'
import { type ReactNode, useCallback, useId, useRef, useState } from 'react'

import { HozoCalendar, type HozoCalendarDay } from './calendar.tsx'
import { rangeLabel } from './calendar-format.ts'
import type { CalendarDate, CalendarMonth, CalendarRange, Weekday } from './calendar-rules.ts'

export interface HozoDateRangePickerProps {
  className?: string
  triggerClassName?: string
  dialogClassName?: string
  calendarClassName?: string
  /** On the `Calendar`'s month header and its grid; see `Calendar`. */
  headerClassName?: string
  /** On the Calendar's two month buttons; see `Calendar`. */
  monthButtonClassName?: string
  gridClassName?: string
  dayClassName?: string
  value?: CalendarRange | null
  onChange?: (range: CalendarRange) => void
  /** Open when it mounts. Uncontrolled after that, like `defaultMonth`. */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  defaultMonth?: CalendarMonth
  /** The month the grid shows, when the caller wants to own it. */
  month?: CalendarMonth
  onMonthChange?: (month: CalendarMonth) => void
  min?: CalendarDate
  max?: CalendarDate
  /** A BCP 47 tag for the month, weekday and day names. */
  locale?: string
  firstDayOfWeek?: Weekday
  /** Which day the grid marks as today. A prop so a test can pin it. */
  today?: CalendarDate
  weeks?: number
  disabled?: boolean
  /**
   * How the chosen range reads on the button.
   *
   * Defaults to `rangeLabel`, which asks `Intl` to write the phrase. An
   * application that wants "2026-09-10 to 2026-09-12" supplies this, because
   * the short forms are a design decision rather than an accessibility one --
   * the button's accessible name is this text, so whatever it returns is what
   * is spoken.
   */
  formatValue?: (range: CalendarRange, locale?: string) => string
  /** What the button says before a value is chosen. By default "Select dates", or the project's translation of it. */
  placeholder?: string
  /** Only reached when `Intl` will not write the range; see `rangeLabel`. */
  rangeSeparator?: string
  dialogLabel?: string
  previousMonthLabel?: string
  nextMonthLabel?: string
  /** What the Calendar's two month buttons draw; see `Calendar`. */
  previousMonthIcon?: ReactNode
  nextMonthIcon?: ReactNode
  /** Drawn before the button's text, and hidden from readers. None by default. */
  icon?: ReactNode
  /** The word that marks today on Native; see `Calendar`. */
  todayLabel?: string
  /** What the two ends of the range are called; see `Calendar`. */
  rangeStartLabel?: string
  rangeEndLabel?: string
  /** Names the button when the caller wants something other than its text. */
  accessibilityLabel?: string
  renderDay?: (day: HozoCalendarDay) => ReactNode
}

/**
 * A button that opens a range `Calendar` in a dialog.
 *
 * `DatePicker`'s shape over the grid #546 added, and the last of the four
 * #148 lists. The behaviours are the same three: `FloatingPositioner`,
 * `DismissableLayer` and `FocusScope`, with the scope's own `autoFocus` off
 * and the grid's on, because APG puts the opening focus on a day rather than
 * on the previous-month button.
 *
 * It closes when the range arrives, which is `DatePicker`'s rule and not a
 * different one: a range `Calendar` reports only a range that has both ends,
 * so the press that fires `onChange` is the press that finished the job.
 * `DateTimePicker` needed a Done button because its two halves complete
 * independently; here there is nothing left to say.
 *
 * The half-chosen start lives in the `Calendar`, so dismissing the dialog
 * discards it by unmounting -- there is no partial range to clear here, and
 * none is ever handed out.
 */
export function HozoDateRangePicker({
  className,
  triggerClassName,
  dialogClassName,
  calendarClassName,
  headerClassName,
  monthButtonClassName,
  gridClassName,
  dayClassName,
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
  firstDayOfWeek,
  today,
  weeks,
  disabled,
  formatValue,
  placeholder: placeholderProp,
  rangeSeparator,
  dialogLabel: dialogLabelProp,
  previousMonthLabel,
  nextMonthLabel,
  previousMonthIcon,
  nextMonthIcon,
  icon,
  todayLabel,
  rangeStartLabel,
  rangeEndLabel,
  accessibilityLabel,
  renderDay,
}: HozoDateRangePickerProps) {
  // A string from the prop, then the project's i18n, then English;
  // `locale` the same way (decision 008).
  const message = useHozoMessage()
  const hozoI18n = useHozoI18n()
  const locale = localeProp ?? hozoI18n.locale
  const dialogLabel = message('hozo.dateRangePicker.dialog', {}, dialogLabelProp)
  const placeholder = message('hozo.dateRangePicker.placeholder', {}, placeholderProp)
  const id = useId()
  const [open, setOpen] = useState(defaultOpen)
  // A stable ref object, not a fresh one per render: `useFloatingPosition`
  // lists `anchorRef` among its effect dependencies, so a new object each
  // time would tear down and rebuild the observers on every render.
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const change = useCallback(
    (next: boolean) => {
      setOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  const choose = (range: CalendarRange) => {
    onChange?.(range)
    change(false)
  }

  const text = value
    ? (formatValue?.(value, locale) ?? rangeLabel(value, locale, { separator: rangeSeparator }))
    : placeholder

  return (
    <div className={className}>
      <button
        data-hozo-pressable=""
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-dialog` : undefined}
        // The field's purpose *and* its value, which one attribute cannot hold.
        //
        // `aria-label` alone was the label, and the value was then only the
        // button's text content. NVDA reads that content and VoiceOver on Safari
        // does not: its walk of this story says "Departure dialog pop up button"
        // and the date appears nowhere, so a VoiceOver user could not hear what
        // was selected. The Native halves had the same hole and close it with
        // `accessibilityValue`; the Web has no equivalent on a button, which has
        // one name and no value.
        //
        // So the name is built from both, which is what `aria-labelledby` is
        // for. The label element is `hidden` and still counted: the accessible
        // name computation reads referenced elements whether or not they are
        // displayed, which is the one place that is true.
        //
        // Absent when no label was given, so the ordinary case keeps its name
        // from its text and its markup unchanged.
        aria-labelledby={accessibilityLabel ? `${id}-name ${id}-value` : undefined}
        disabled={disabled}
        data-hozo-disabled={disabled ? '' : undefined}
        className={triggerClassName}
        onClick={() => change(!open)}
      >
        {icon ? <span aria-hidden="true">{icon}</span> : null}
        {accessibilityLabel ? (
          <>
            <span id={`${id}-name`} hidden>
              {accessibilityLabel}
            </span>
            <span id={`${id}-value`}>{text}</span>
          </>
        ) : (
          text
        )}
      </button>
      {open ? (
        <FloatingPositioner
          topLayer
          anchorRef={triggerRef}
          placement="bottom-start"
          offset={4}
          flip
          shift
        >
          {() => (
            <DismissableLayer onDismiss={() => change(false)}>
              {/*
                `aria-modal` with the focus trap that backs it. Announcing a
                modal without trapping Tab is the worse half of the pair: a
                screen reader stops offering the rest of the page while the
                keyboard walks straight out of the dialog.
              */}
              <FocusScope autoFocus={false} restoreFocus>
                <div
                  role="dialog"
                  aria-modal="true"
                  id={`${id}-dialog`}
                  aria-label={dialogLabel}
                  className={dialogClassName}
                >
                  <HozoCalendar
                    range
                    autoFocus
                    className={calendarClassName}
                    headerClassName={headerClassName}
                    monthButtonClassName={monthButtonClassName}
                    gridClassName={gridClassName}
                    dayClassName={dayClassName}
                    value={value}
                    onChange={choose}
                    defaultMonth={defaultMonth}
                    month={month}
                    onMonthChange={onMonthChange}
                    min={min}
                    max={max}
                    locale={locale}
                    firstDayOfWeek={firstDayOfWeek}
                    today={today}
                    weeks={weeks}
                    previousMonthLabel={previousMonthLabel}
                    nextMonthLabel={nextMonthLabel}
                    previousMonthIcon={previousMonthIcon}
                    nextMonthIcon={nextMonthIcon}
                    todayLabel={todayLabel}
                    rangeStartLabel={rangeStartLabel}
                    rangeEndLabel={rangeEndLabel}
                    renderDay={renderDay}
                  />
                </div>
              </FocusScope>
            </DismissableLayer>
          )}
        </FloatingPositioner>
      ) : null}
    </div>
  )
}

export {
  HozoDateRangePicker as DateRangePicker,
  type HozoDateRangePickerProps as DateRangePickerProps,
}
