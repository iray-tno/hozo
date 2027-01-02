import { hozoTextChildren, useHozoI18n, useHozoMessage } from '@hozo/behaviors'
import { usePressableInteraction } from '@hozo/behaviors/pressable-interaction'
import { hozoSplitTextStyle } from '@hozo/engine'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { Children, Fragment, isValidElement, type ReactNode, useEffect, useState } from 'react'
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { dayLabel, dayNumber, monthLabel, weekdayLabels } from './calendar-format.ts'
import {
  addMonths,
  type CalendarCell,
  type CalendarDate,
  type CalendarMonth,
  type CalendarRange,
  compareDates,
  daysInMonth,
  isSameDay,
  isWithin,
  isWithinRange,
  monthGrid,
  orderRange,
  todayLocal,
  type Weekday,
  firstDayOfWeek as weekStartFor,
} from './calendar-rules.ts'
import { nonControlClassFacts } from './class-facts.native.ts'
import { ControlIcon } from './control-icon.native.tsx'
import {
  type CalendarDayClassFacts,
  calendarDayClassConstants,
  type FormButtonClassFacts,
  formButtonClassConstants,
} from './owner-facts.native.ts'

export interface HozoCalendarDay {
  date: CalendarDate
  /** From a neighbouring month, drawn so the weeks are whole. */
  outside: boolean
  /** Chosen, which for a range means anywhere in it including both ends. */
  selected: boolean
  /** The first day of a range, and false in single mode. */
  rangeStart: boolean
  /** The last day of a range, and false in single mode. */
  rangeEnd: boolean
  /** Between the ends rather than at one, so a style can fill the middle. */
  inRange: boolean
  /** Today where the viewer is, or whatever `today` was set to. */
  today: boolean
  /** Outside `min`/`max`, so it cannot be chosen. */
  disabled: boolean
  /**
   * On the Web this holds the grid's single tab stop.
   *
   * Carried here so one `renderDay` works on both platforms, and always
   * `false`: there is no roving tab index to hold, because React Native has
   * no tab order to rove within.
   */
  focused: boolean
}

interface Shared {
  /**
   * Tailwind classes, the same prop the Web half takes.
   *
   * Wrapper, header and grid resolve through the project's candidate map.
   * Their typography reaches owned labels; explicit Native styles win.
   * Custom renderDay elements keep ownership of their own text/layout.
   */
  className?: string
  /** Each cell's classes use its Web td facts, ARIA/data state and local events. */
  dayClassName?: string
  headerClassName?: string
  /** On the box around weekday headings and weeks, like the Web table. */
  gridClassName?: string
  /** Each month button resolves this with its own interaction/bounds facts. */
  monthButtonClassName?: string
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoCalendarStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared header class contribution (RFC 010). */
  hozoHeaderStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared grid class contribution (RFC 010). */
  hozoGridStyle?: () => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared month button class contribution (RFC 010). */
  hozoMonthButtonStyle?: (state: FormButtonClassFacts) => StyleProp<ViewStyle | TextStyle>
  /** @internal Complete prepared day cell class contribution (RFC 010). */
  hozoDayStyle?: (state: CalendarDayClassFacts) => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  /** @internal Resolved picker ancestry, below Calendar's own declarations. */
  hozoInheritedTextStyle?: StyleProp<TextStyle>
  headerStyle?: StyleProp<ViewStyle>
  weekStyle?: StyleProp<ViewStyle>
  dayStyle?: StyleProp<ViewStyle>
  dayTextStyle?: StyleProp<TextStyle>
  /**
   * On each of the two month buttons.
   *
   * The Web half's reason is a pointer target that Preflight collapses to four
   * pixels; here a `Pressable` has no such default and the buttons are usable
   * without it. It exists because the two halves keep the same prop list, and
   * because a hit area is worth being able to set on a phone too -- 44 by 44
   * is the platform guidance and a glyph is not that.
   */
  monthButtonStyle?: StyleProp<ViewStyle>
  /** The month shown first. Defaults to `value`'s month, else `today`'s. */
  defaultMonth?: CalendarMonth
  /**
   * The month shown, when the caller wants to own it.
   *
   * Controlled in the ordinary React sense: while this is set the grid shows
   * what it says and nothing else moves it, so a month that should change on
   * its own has to change through `onMonthChange`. A caller that hands over a
   * `month` and ignores `onMonthChange` gets paging buttons that appear to do
   * nothing -- the same bargain a controlled `<input>` makes.
   *
   * Wins over `defaultMonth`, which is then the initial value of state
   * nothing reads.
   */
  month?: CalendarMonth
  onMonthChange?: (month: CalendarMonth) => void
  min?: CalendarDate
  max?: CalendarDate
  /** A BCP 47 tag for the month, weekday and day names. */
  locale?: string
  /** Overrides what `locale` implies; see `firstDayOfWeek` in the rules. */
  firstDayOfWeek?: Weekday
  /**
   * Which day to mark as today.
   *
   * A prop so a test does not depend on when it ran. Left out, it is the
   * viewer's own civil date.
   */
  today?: CalendarDate
  weeks?: number
  /**
   * Carried and ignored on Native.
   *
   * On the Web this puts DOM focus on the focused day when the grid mounts.
   * React Native has no DOM focus to move and no tab order to move it
   * within, so the prop has nothing to do here -- but the type still has to
   * accept it, or one piece of universal source would stop compiling on one
   * of the two platforms.
   */
  autoFocus?: boolean
  accessibilityLabel?: string
  /**
   * The chrome's words, because Hozo does not own a message catalogue.
   *
   * #157 leaves string extraction to `i18next` and its peers; the dates
   * themselves come from `Intl` and need no dictionary.
   */
  previousMonthLabel?: string
  nextMonthLabel?: string
  /**
   * What the two month buttons draw, hidden from readers, who have the labels.
   * `‹` and `›` by default. They point back and forward, so a drawn one turns
   * round where the reading does.
   */
  previousMonthIcon?: ReactNode
  nextMonthIcon?: ReactNode
  /**
   * The word that marks today, because nothing else can.
   *
   * The Web half says `aria-current="date"` and a screen reader supplies the
   * wording in its own language. React Native has no equivalent: there is no
   * `current` in `accessibilityState`, and `setStateDescription` -- which
   * would be the semantic home for it -- is not reachable from JavaScript
   * (`docs/decisions/001`). So the only channel is text, and text needs a
   * word, and a word has to be the application's.
   *
   * It goes through `accessibilityValue.text` rather than into
   * `accessibilityLabel`. `BaseViewManager` joins label, state descriptions
   * and value text with ", " into one `contentDescription`, so React Native
   * composes "Thursday, September 24, 2026, today" and the label stays the
   * date. Empty opts out.
   */
  todayLabel?: string
  renderDay?: (day: HozoCalendarDay) => ReactNode
}

/** One day at a time. */
export interface HozoCalendarSingleProps extends Shared {
  range?: false
  value?: CalendarDate | null
  onChange?: (date: CalendarDate) => void
}

/**
 * Two days and everything between them.
 *
 * Discriminated props rather than a second component, following
 * `@hozo/patterns`' `Listbox`. `onChange` fires with a complete range and
 * never with half of one: the first press is held internally, so a caller is
 * never handed a start with no end.
 */
export interface HozoCalendarRangeProps extends Shared {
  range: true
  value?: CalendarRange | null
  onChange?: (range: CalendarRange) => void
  /**
   * The words the ends are announced with, on top of their dates.
   *
   * `accessibilityState.selected` says a day is in the range and cannot say
   * which end it is. So the ends say it in text, joined onto `todayLabel`'s
   * channel -- `accessibilityValue.text` -- because that is the one slot React
   * Native gives a view for something that is neither its name nor a state it
   * knows the word for (#526).
   */
  rangeStartLabel?: string
  rangeEndLabel?: string
}

export type HozoCalendarProps = HozoCalendarSingleProps | HozoCalendarRangeProps

const cellKey = (date: CalendarDate) => `${date.year}-${date.month}-${date.day}`

/** The selection as a range, whichever shape it arrived in. */
function chosenRange(props: HozoCalendarProps): CalendarRange | null {
  if (props.range === true) return props.value ?? null
  if (!props.value) return null
  return { start: props.value, end: props.value }
}

/**
 * Everything a cell is. A pending start counts as a range of one day, so the
 * person who has just pressed it hears that they chose something.
 */
function dayState(
  cell: CalendarCell,
  at: {
    ranged: boolean
    chosen: CalendarRange | null
    pending: CalendarDate | null
    today: CalendarDate
    bounds: { min?: CalendarDate; max?: CalendarDate }
  },
): HozoCalendarDay {
  const range = at.pending ? { start: at.pending, end: at.pending } : at.chosen
  const selected = range ? isWithinRange(cell.date, range) : false
  // Only in range mode, so a single grid's one selected day does not also
  // answer to the range selectors and pick up an end cap in someone's CSS.
  const ends = at.ranged ? range : null
  const rangeStart = ends !== null && isSameDay(cell.date, ends.start)
  const rangeEnd = ends !== null && isSameDay(cell.date, ends.end)
  return {
    date: cell.date,
    outside: cell.outside,
    selected,
    rangeStart,
    rangeEnd,
    inRange: ends !== null && selected && !rangeStart && !rangeEnd,
    today: isSameDay(cell.date, at.today),
    disabled: !isWithin(cell.date, at.bounds),
    focused: false,
  }
}

/**
 * The words that go in `accessibilityValue.text`, joined here rather than by
 * React Native.
 *
 * `BaseViewManager` joins the label, the state descriptions and this into one
 * `contentDescription`, but it is one slot -- so a day that is both today and
 * the start of a range has to arrive already joined. Comma and a space, the
 * same separator React Native would have used.
 */
function spokenExtras(
  day: HozoCalendarDay,
  words: { todayLabel?: string; rangeStartLabel?: string; rangeEndLabel?: string },
): string {
  const said: string[] = []
  if (day.rangeStart && words.rangeStartLabel) said.push(words.rangeStartLabel)
  else if (day.rangeEnd && words.rangeEndLabel) said.push(words.rangeEndLabel)
  if (day.today && words.todayLabel) said.push(words.todayLabel)
  return said.join(', ')
}

const weekKey = (week: readonly CalendarCell[]) => {
  const opening = week[0]
  return opening ? cellKey(opening.date) : ''
}

/** Whether a whole month sits outside the bounds, so paging to it is pointless. */
function monthIsReachable(month: CalendarMonth, min?: CalendarDate, max?: CalendarDate): boolean {
  const last = { ...month, day: daysInMonth(month.year, month.month) }
  if (min && compareDates(last, min) < 0) return false
  if (max && compareDates({ ...month, day: 1 }, max) > 0) return false
  return true
}

function monthStep(month: CalendarMonth, months: number): CalendarMonth {
  const at = addMonths({ ...month, day: 1 }, months)
  return { year: at.year, month: at.month }
}

/** Whether there is text directly in `content`, through any fragments. */
function holdsText(content: ReactNode): boolean {
  return Children.toArray(content).some(
    (child) =>
      typeof child === 'string' ||
      typeof child === 'number' ||
      (isValidElement<{ children?: ReactNode }>(child) &&
        child.type === Fragment &&
        holdsText(child.props.children)),
  )
}

// Native activates a Pressable, but this shared class prop belongs to a Web
// td: aria-disabled does not make a td match :disabled or blur it. A leaf
// scopes interaction updates without reevaluating the caller's renderDay.
function CalendarDay({
  day,
  label,
  extra,
  content,
  className,
  hozoDayStyle,
  style,
  textStyle,
  inheritedText,
  onChoose,
}: {
  day: HozoCalendarDay
  label: string
  extra: string
  content: ReactNode
  className?: string
  hozoDayStyle?: (state: CalendarDayClassFacts) => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  inheritedText: StyleProp<TextStyle>
  onChoose: () => void
}) {
  const { state, handlers } = usePressableInteraction({ focusVisible: true })
  const facts = {
    ...calendarDayClassConstants,
    ...state,
    'aria-selected': day.selected,
    'aria-disabled': day.disabled,
    'data-hozo-outside': day.outside,
    'data-hozo-disabled': day.disabled,
    'data-hozo-range-start': day.rangeStart,
    'data-hozo-range-end': day.rangeEnd,
    'data-hozo-in-range': day.inRange,
  } satisfies CalendarDayClassFacts
  const [box, text] = hozoSplitTextStyle(
    StyleSheet.flatten([
      { flex: 1 },
      hozoDayStyle ? hozoDayStyle(facts) : hozoClasses(className, facts),
      hozoAuthoredStyle(style),
    ]) ?? {},
  )
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: day.selected, disabled: day.disabled }}
      accessibilityValue={extra ? { text: extra } : undefined}
      disabled={day.disabled}
      style={box as ViewStyle}
      onPress={() => {
        if (!day.disabled) onChoose()
      }}
      onHoverIn={handlers.hoverIn}
      onHoverOut={handlers.hoverOut}
      onFocus={handlers.focus}
      onBlur={handlers.blur}
      onPressIn={handlers.pressIn}
      onPressOut={handlers.pressOut}
      onPointerDown={handlers.pointerDown}
      onKeyDown={handlers.keyDown}
    >
      {/* As on the default path, primitive custom labels need a Text, and so
        does text in a fragment. Do not wrap arbitrary caller-owned layouts or
        clone their elements. */}
      {typeof content === 'string' || typeof content === 'number' ? (
        <Text style={[inheritedText, text as TextStyle, textStyle]}>{content}</Text>
      ) : holdsText(content) ? (
        hozoTextChildren(content, [inheritedText, text as TextStyle, textStyle])
      ) : (
        content
      )}
    </Pressable>
  )
}

// A leaf keeps a button's hover/press/focus out of the 42-day render path.
// It uses the existing local tracker, not a calendar-wide event context.
function CalendarMonthButton({
  label,
  children,
  disabled,
  className,
  hozoMonthButtonStyle,
  style,
  inheritedText,
  onPress,
}: {
  label: string
  /** The icon. */
  children: ReactNode
  disabled: boolean
  className?: string
  hozoMonthButtonStyle?: (state: FormButtonClassFacts) => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  inheritedText: StyleProp<TextStyle>
  onPress: () => void
}) {
  const { state, handlers } = usePressableInteraction({ focusVisible: true })
  useEffect(() => {
    if (disabled) {
      handlers.blur()
      handlers.pressOut()
    }
  }, [disabled, handlers])
  const facts = {
    ...formButtonClassConstants,
    ...state,
    disabled,
    enabled: !disabled,
    pressed: !disabled && state.pressed,
    focused: !disabled && state.focused,
    focusVisible: !disabled && state.focusVisible,
  } satisfies FormButtonClassFacts
  const [box, text] = hozoSplitTextStyle(
    StyleSheet.flatten([
      hozoMonthButtonStyle ? hozoMonthButtonStyle(facts) : hozoClasses(className, facts),
      hozoAuthoredStyle(style),
    ]) ?? {},
  )
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={box as ViewStyle}
      onPress={() => {
        if (!disabled) onPress()
      }}
      onHoverIn={handlers.hoverIn}
      onHoverOut={handlers.hoverOut}
      onFocus={() => {
        if (!disabled) handlers.focus()
      }}
      onBlur={handlers.blur}
      onPressIn={() => {
        if (!disabled) handlers.pressIn()
      }}
      onPressOut={handlers.pressOut}
      onPointerDown={handlers.pointerDown}
      onKeyDown={handlers.keyDown}
    >
      <ControlIcon style={[inheritedText, text as TextStyle]}>{children}</ControlIcon>
    </Pressable>
  )
}

/**
 * A month grid for React Native, reached by touch rather than by arrow keys.
 *
 * The keyboard half of the Web component has no counterpart here, and its
 * absence is the platform rather than an omission: React Native has no tab
 * order, `View` takes no `tabIndex`, and hardware key events reach only a
 * `TextInput`. So this side carries no roving focus and no `moveFocus` --
 * every day is its own `Pressable`, which is what TalkBack and VoiceOver
 * walk and what a finger lands on.
 *
 * Each day's accessible name is the whole date, weekday included, matching
 * the Web half. The weekday header is a row of plain text kept out of the
 * accessibility tree, since the names already say which day they are.
 */
export function HozoCalendar(props: HozoCalendarProps) {
  const {
    className,
    headerClassName,
    gridClassName,
    monthButtonClassName,
    dayClassName,
    hozoCalendarStyle,
    hozoHeaderStyle,
    hozoGridStyle,
    hozoMonthButtonStyle,
    hozoDayStyle,
    style,
    hozoInheritedTextStyle,
    headerStyle,
    weekStyle,
    dayStyle,
    dayTextStyle,
    monthButtonStyle,
    defaultMonth,
    month,
    onMonthChange,
    min,
    max,
    locale: localeProp,
    firstDayOfWeek,
    today,
    weeks,
    accessibilityLabel,
    previousMonthLabel: previousMonthLabelProp,
    nextMonthLabel: nextMonthLabelProp,
    previousMonthIcon = '‹',
    nextMonthIcon = '›',
    todayLabel: todayLabelProp,
    renderDay,
  } = props
  if (hozoCalendarStyle && className !== undefined)
    throw new Error('Prepared Calendar styles must consume className')
  if (hozoHeaderStyle && headerClassName !== undefined)
    throw new Error('Prepared Calendar styles must consume headerClassName')
  if (hozoGridStyle && gridClassName !== undefined)
    throw new Error('Prepared Calendar styles must consume gridClassName')
  if (hozoMonthButtonStyle && monthButtonClassName !== undefined)
    throw new Error('Prepared Calendar styles must consume monthButtonClassName')
  if (hozoDayStyle && dayClassName !== undefined)
    throw new Error('Prepared Calendar styles must consume dayClassName')
  // A string from the prop, then the project's i18n, then English;
  // `locale` the same way (decision 008).
  const message = useHozoMessage()
  const hozoI18n = useHozoI18n()
  const locale = localeProp ?? hozoI18n.locale
  const previousMonthLabel = message('hozo.calendar.previousMonth', {}, previousMonthLabelProp)
  const nextMonthLabel = message('hozo.calendar.nextMonth', {}, nextMonthLabelProp)
  const todayLabel = message('hozo.calendar.today', {}, todayLabelProp)

  const currentDay = today ?? todayLocal()
  const weekStart = firstDayOfWeek ?? weekStartFor(locale)

  // Held as a range on both paths, the way the Web half does and for the same
  // reason: a single selection is a range whose ends are the same day, so
  // every question about a cell has one answer to read.
  const ranged = props.range === true
  const chosen = chosenRange(props)
  const [pending, setPending] = useState<CalendarDate | null>(null)
  const rangeStartLabel =
    props.range === true
      ? message('hozo.calendar.rangeStart', {}, props.rangeStartLabel)
      : undefined
  const rangeEndLabel =
    props.range === true ? message('hozo.calendar.rangeEnd', {}, props.rangeEndLabel) : undefined

  const choose = (date: CalendarDate) => {
    if (!isWithin(date, { min, max })) return
    if (props.range !== true) {
      props.onChange?.(date)
      return
    }
    if (pending === null) {
      setPending(date)
      return
    }
    setPending(null)
    props.onChange?.(orderRange(pending, date))
  }

  const opening = chosen?.start ?? currentDay
  const [ownMonth, setOwnMonth] = useState<CalendarMonth>(
    () => defaultMonth ?? { year: opening.year, month: opening.month },
  )
  const controlled = month !== undefined
  const shown = month ?? ownMonth

  // Not inside a `setOwnMonth` updater, where it used to be. An updater has
  // to be pure -- React is free to run it twice -- and a listener called from
  // inside one is called twice with it.
  const page = (months: number) => {
    const next = monthStep(shown, months)
    if (!controlled) setOwnMonth(next)
    onMonthChange?.(next)
  }

  const labels = weekdayLabels(weekStart, locale)
  const grid = monthGrid({ year: shown.year, month: shown.month, firstDayOfWeek: weekStart, weeks })
  // Typography is inherited down the Web's group/header/table branches,
  // not drawn on a Native View. Only labels owned here receive these
  // declarations; this is not a provider or a clone of custom day layouts.
  const [rootBox, rootText] = hozoSplitTextStyle(
    StyleSheet.flatten([
      hozoCalendarStyle ? hozoCalendarStyle() : hozoClasses(className, nonControlClassFacts),
      hozoAuthoredStyle(style),
    ]) ?? {},
  )
  const [headerBox, headerText] = hozoSplitTextStyle(
    StyleSheet.flatten([
      hozoHeaderStyle ? hozoHeaderStyle() : hozoClasses(headerClassName, nonControlClassFacts),
      hozoAuthoredStyle(headerStyle),
    ]) ?? {},
  )
  const [gridBox, gridText] = hozoSplitTextStyle(
    StyleSheet.flatten(
      hozoGridStyle ? hozoGridStyle() : hozoClasses(gridClassName, nonControlClassFacts),
    ) ?? {},
  )

  return (
    <View
      accessibilityRole="grid"
      accessibilityLabel={accessibilityLabel}
      style={rootBox as ViewStyle}
    >
      <View style={headerBox as ViewStyle}>
        <CalendarMonthButton
          label={previousMonthLabel}
          disabled={!monthIsReachable(monthStep(shown, -1), min, max)}
          className={monthButtonClassName}
          hozoMonthButtonStyle={hozoMonthButtonStyle}
          style={monthButtonStyle}
          inheritedText={[hozoInheritedTextStyle, rootText as TextStyle, headerText as TextStyle]}
          onPress={() => page(-1)}
        >
          {previousMonthIcon}
        </CalendarMonthButton>
        {/*
          `accessibilityLiveRegion` so Android announces the month when the
          paging buttons change it. iOS has no equivalent on a `View`; there
          the day cells carry the month in their own names, which is what a
          VoiceOver user hears on arriving at one.
        */}
        <Text
          accessibilityLiveRegion="polite"
          style={[hozoInheritedTextStyle, rootText as TextStyle, headerText as TextStyle]}
        >
          {monthLabel(shown, locale)}
        </Text>
        <CalendarMonthButton
          label={nextMonthLabel}
          disabled={!monthIsReachable(monthStep(shown, 1), min, max)}
          className={monthButtonClassName}
          hozoMonthButtonStyle={hozoMonthButtonStyle}
          style={monthButtonStyle}
          inheritedText={[hozoInheritedTextStyle, rootText as TextStyle, headerText as TextStyle]}
          onPress={() => page(1)}
        >
          {nextMonthIcon}
        </CalendarMonthButton>
      </View>
      {/* One box owns the table's classes. Repeating them on each week
          would repeat padding/borders and cannot draw a grid background. */}
      <View style={gridBox as ViewStyle}>
        <View
          importantForAccessibility="no-hide-descendants"
          style={[{ flexDirection: 'row' }, weekStyle]}
        >
          {labels.map((label) => (
            <Text
              key={label.long}
              style={[
                { flex: 1, textAlign: 'center' },
                hozoInheritedTextStyle,
                rootText as TextStyle,
                gridText as TextStyle,
              ]}
            >
              {label.short}
            </Text>
          ))}
        </View>
        {grid.map((week) => (
          <View key={weekKey(week)} style={[{ flexDirection: 'row' }, weekStyle]}>
            {week.map((cell) => {
              const day = dayState(cell, {
                ranged,
                chosen,
                pending,
                today: currentDay,
                bounds: { min, max },
              })
              const said = spokenExtras(day, { todayLabel, rangeStartLabel, rangeEndLabel })
              const content = renderDay ? renderDay(day) : dayNumber(cell.date, locale)
              return (
                <CalendarDay
                  key={cellKey(cell.date)}
                  day={day}
                  label={dayLabel(cell.date, locale)}
                  extra={said}
                  content={content}
                  className={dayClassName}
                  hozoDayStyle={hozoDayStyle}
                  style={dayStyle}
                  textStyle={dayTextStyle}
                  inheritedText={[
                    hozoInheritedTextStyle,
                    rootText as TextStyle,
                    gridText as TextStyle,
                  ]}
                  onChoose={() => choose(cell.date)}
                />
              )
            })}
          </View>
        ))}
      </View>
    </View>
  )
}

export { HozoCalendar as Calendar, type HozoCalendarProps as CalendarProps }
