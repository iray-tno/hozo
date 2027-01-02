/**
 * A plan of work over days and weeks for Web and React Native (#3345).
 *
 * A bar is as wide as its effort needs on the days its person works, so it is
 * wider over a weekend and for someone with less of each day to give. The app
 * says what a day holds (`capacity`); the chart never decides who is away.
 *
 * ## The bars are the buttons
 *
 * The list of titles stays in place while the days scroll beside it, so a
 * title and its bar are in two boxes. A bar's name says everything its row
 * shows, and the list is hidden from a screen reader: it would read every
 * title and then every title again. It also keeps something to focus inside
 * the box that scrolls, which a keyboard could not reach otherwise.
 */

import {
  cx,
  hozoGanttChartMessages,
  Pressable,
  ScrollView,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import {
  addDays,
  type CalendarDate,
  dayLabel,
  dayNumber,
  firstDayOfWeek as firstDayOfWeekIn,
  monthLabel,
  todayLocal,
  type Weekday,
} from '@hozo/form'
import { useMemo, useState } from 'react'
import {
  type GanttCapacity,
  type GanttHeading,
  type GanttRow,
  type GanttScale,
  type GanttTask,
  ganttDaysBetween,
  ganttMonths,
  ganttWeekdays,
  layoutGantt,
} from './gantt-chart-model.ts'
import { HozoSegmentedControl } from './segmented-control.tsx'
import { HozoBadge } from './status.tsx'

export type { GanttCapacity, GanttScale, GanttSpan, GanttTask } from './gantt-chart-model.ts'
export { ganttEffortBetween, ganttTaskSpan, ganttWeekdays } from './gantt-chart-model.ts'

export interface GanttPerson {
  id: string
  name: string
}

export interface HozoGanttChartProps {
  /** The work, one row each, in the order given. */
  tasks: readonly GanttTask[]
  /** Names for the tasks' `assigneeId`. */
  people?: readonly GanttPerson[]
  /**
   * The share of a day a person has for this work, `0` to `1`. Defaults to
   * whole weekdays and no weekend. Keep it stable between renders, as every
   * bar is measured again when it changes.
   */
  capacity?: GanttCapacity
  /** Optional heading shown above the chart. */
  title?: string
  /** First day shown. Defaults to the start of the first task's week. */
  from?: CalendarDate
  /** Last day shown. Defaults to the end of the last task's week, or later to fill the chart. */
  to?: CalendarDate
  /** Controlled width of a day. */
  scale?: GanttScale
  /** Initial width of a day when uncontrolled. Defaults to `"day"`. */
  defaultScale?: GanttScale
  /** Called when the user picks another scale. */
  onScaleChange?: (scale: GanttScale) => void
  /** Controlled selected task id. */
  selectedTaskId?: string | null
  /** Initial selected task id when uncontrolled. */
  defaultSelectedTaskId?: string | null
  /** Called when the user selects a task, or presses the selected one again. */
  onSelectTask?: (task: GanttTask | null) => void
  /** Which day to mark as today. Defaults to today where the viewer is. */
  today?: CalendarDate
  /** First day of a week. Defaults to the locale's. */
  firstDayOfWeek?: Weekday
  /** A BCP 47 tag for the dates. */
  locale?: string
  /** Accessible name for the chart. Defaults to `title` or `"Gantt chart"`. */
  accessibilityLabel?: string
  /** Message shown when `tasks` is empty. */
  emptyMessage?: string
  /** Extra classes applied to the outer frame. */
  className?: string
}

const DAY_WIDTH: Record<GanttScale, number> = { day: 36, week: 14, month: 5 }
/** About a thousand pixels in each scale, so that a short plan does not leave the box half empty. */
const AT_LEAST: Record<GanttScale, number> = { day: 28, week: 70, month: 210 }
/** Narrower than this, a bar has no room for a letter of its title, which is in the list. */
const BAR_LABEL = 40
/** Narrower than this, a month's name is cut to a letter or two and says nothing. */
const MONTH_LABEL = 72

const FRAME =
  'flex w-full flex-col overflow-hidden rounded-hozo-surface border border-hozo-border bg-hozo-surface text-sm text-hozo-text-body shadow-hozo-surface'
const HEADER =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const HEADER_LEFT = 'flex min-w-0 max-w-full flex-row flex-wrap items-center gap-2'
const HEADER_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'

const BODY = 'flex w-full flex-row'
const LIST = 'flex w-28 shrink-0 flex-col border-e border-hozo-border sm:w-48'
const LIST_HEAD =
  'flex h-14 flex-col justify-end border-b border-hozo-border bg-hozo-surface-sunken px-3 py-1'
const LIST_HEAD_TEXT = 'text-xs font-semibold text-hozo-text-muted'
const LIST_ROW = 'flex h-12 flex-col justify-center border-b border-hozo-border-subtle px-3'
const LIST_ROW_SELECTED = 'bg-hozo-accent-subtle'
const LIST_TITLE = 'text-xs font-medium text-hozo-text'
const LIST_PERSON = 'text-xs text-hozo-text-muted'

const SCROLLER = 'min-w-0 flex-1'
const CHART = 'relative flex flex-col'
const AXIS = 'relative h-14 border-b border-hozo-border bg-hozo-surface-sunken'
const AXIS_MONTH = 'absolute top-0 flex h-7 flex-row items-center overflow-hidden px-2'
// Not on the first, which is beside the list's own.
const AXIS_MONTH_EDGE = 'border-s border-hozo-border'
const AXIS_MONTH_TEXT = 'text-xs font-semibold text-hozo-text'
const AXIS_TICK =
  'absolute bottom-0 flex h-7 flex-row items-center justify-center overflow-hidden border-s border-hozo-border-subtle'
const AXIS_TICK_TEXT = 'font-mono text-xs text-hozo-text-muted'
const AXIS_TODAY_TEXT = 'font-mono text-xs font-semibold text-hozo-accent'

const DAYS_OFF = 'absolute top-14 bottom-0 bg-hozo-surface-raised'
const TODAY_LINE = 'absolute top-14 bottom-0 border-s-2 border-hozo-accent'
const ROW = 'relative h-12 border-b border-hozo-border-subtle'

const BAR =
  'absolute top-2 bottom-2 flex flex-row items-center overflow-hidden rounded-hozo-inset border text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const BAR_PLACED = 'border-hozo-accent bg-hozo-accent-subtle'
const BAR_SELECTED = 'border-2 border-hozo-accent bg-hozo-accent-subtle'
const BAR_NO_DAYS = 'border-dashed border-hozo-danger bg-hozo-danger-subtle'
const BAR_OFF = 'absolute top-0 bottom-0 bg-hozo-surface-raised'
// The days worked. The two fills above are too close to tell apart in the light theme.
const BAR_WORK = 'absolute bottom-0 h-1 bg-hozo-accent web:forced-colors:bg-[Highlight]'
// `relative`, so that it is over the days off and not under them.
const BAR_TITLE = 'relative min-w-0 flex-1 px-2 text-xs font-medium text-hozo-text'

const DETAIL_PANEL =
  'flex flex-col gap-2 border-t border-hozo-border bg-hozo-surface-sunken px-3 py-3'
const DETAIL_HEADER = 'flex flex-row flex-wrap items-center gap-2'
const DETAIL_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const DETAIL_META = 'flex flex-row flex-wrap items-center gap-3'
const DETAIL_FACT = 'max-w-full web:wrap-anywhere text-xs text-hozo-text-muted'
const EMPTY = 'px-4 py-6 text-center text-sm text-hozo-text-muted'

export function HozoGanttChart({
  tasks,
  people,
  capacity = ganttWeekdays,
  title,
  from,
  to,
  scale: controlledScale,
  defaultScale = 'day',
  onScaleChange,
  selectedTaskId,
  defaultSelectedTaskId = null,
  onSelectTask,
  today,
  firstDayOfWeek,
  locale,
  accessibilityLabel,
  emptyMessage,
  className,
}: HozoGanttChartProps) {
  const say = useHozoMessage(hozoGanttChartMessages)
  const [ownScale, setOwnScale] = useState<GanttScale>(defaultScale)
  const [ownSelectedId, setOwnSelectedId] = useState<string | null>(defaultSelectedTaskId)
  const scale = controlledScale ?? ownScale
  const selectedId = selectedTaskId !== undefined ? selectedTaskId : ownSelectedId
  const weekStart = firstDayOfWeek ?? firstDayOfWeekIn(locale)

  const layout = useMemo(
    () =>
      layoutGantt(tasks, {
        capacity,
        from,
        to,
        firstDayOfWeek: weekStart,
        atLeast: AT_LEAST[scale],
      }),
    [tasks, capacity, from, to, weekStart, scale],
  )
  const names = useMemo(() => new Map(people?.map(({ id, name }) => [id, name])), [people])
  const titles = useMemo(() => new Map(tasks.map((task) => [task.id, task.title])), [tasks])

  const nameOf = (task: GanttTask) =>
    task.assigneeId === undefined ? undefined : names.get(task.assigneeId)
  const effortOf = (task: GanttTask) =>
    say(task.effort === 1 ? 'hozo.ganttChart.oneEffort' : 'hozo.ganttChart.effort', {
      count: task.effort,
    })
  const day = (date: CalendarDate) => dayLabel(date, locale)

  const barLabel = ({ task, span }: GanttRow) => {
    const effort = effortOf(task)
    if (!span)
      return say('hozo.ganttChart.barNoDays', { title: task.title, effort, start: day(task.start) })
    const assignee = nameOf(task)
    const facts = { title: task.title, start: day(span.start), end: day(span.end), effort }
    return assignee === undefined
      ? say('hozo.ganttChart.bar', facts)
      : say('hozo.ganttChart.barAssigned', { ...facts, assignee })
  }

  const select = (task: GanttTask) => {
    const next = selectedId === task.id ? null : task
    if (selectedTaskId === undefined) setOwnSelectedId(next?.id ?? null)
    onSelectTask?.(next)
  }

  const selected = layout?.rows.find(({ task }) => task.id === selectedId)
  const selectedName = selected && nameOf(selected.task)
  const after = selected?.task.dependsOn?.flatMap((id) => titles.get(id) ?? [])

  return (
    <Section
      accessibilityLabel={accessibilityLabel ?? title ?? say('hozo.ganttChart.label')}
      className={cx(FRAME, className)}
    >
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {say(tasks.length === 1 ? 'hozo.ganttChart.oneTask' : 'hozo.ganttChart.tasks', {
              count: tasks.length,
            })}
          </HozoBadge>
        </View>
        <HozoSegmentedControl
          accessibilityLabel={say('hozo.ganttChart.scale')}
          options={[
            { value: 'day', label: say('hozo.ganttChart.scaleDay') },
            { value: 'week', label: say('hozo.ganttChart.scaleWeek') },
            { value: 'month', label: say('hozo.ganttChart.scaleMonth') },
          ]}
          value={scale}
          onValueChange={(next: GanttScale) => {
            if (controlledScale === undefined) setOwnScale(next)
            onScaleChange?.(next)
          }}
        />
      </View>

      {!layout || tasks.length === 0 ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.ganttChart.empty')}</Text>
      ) : (
        <View className={BODY}>
          <View className={LIST} aria-hidden={true}>
            <View className={LIST_HEAD}>
              <Text className={LIST_HEAD_TEXT}>{say('hozo.ganttChart.task')}</Text>
            </View>
            {layout.rows.map(({ task }) => {
              const name = nameOf(task)
              return (
                <View
                  key={task.id}
                  className={cx(LIST_ROW, task.id === selectedId && LIST_ROW_SELECTED)}
                >
                  <Text className={LIST_TITLE} numberOfLines={1}>
                    {task.title}
                  </Text>
                  {name === undefined ? null : (
                    <Text className={LIST_PERSON} numberOfLines={1}>
                      {name}
                    </Text>
                  )}
                </View>
              )
            })}
          </View>

          <ScrollView horizontal className={SCROLLER}>
            <View className={CHART} style={{ width: layout.days * DAY_WIDTH[scale] }}>
              <Axis
                from={layout.from}
                days={layout.days}
                scale={scale}
                today={today ?? todayLocal()}
                locale={locale}
              />
              {layout.off.map((run) => (
                <View
                  key={run.offset}
                  aria-hidden={true}
                  className={DAYS_OFF}
                  style={{
                    insetInlineStart: run.offset * DAY_WIDTH[scale],
                    width: run.days * DAY_WIDTH[scale],
                  }}
                />
              ))}
              {layout.rows.map((row) => (
                <View key={row.task.id} className={ROW}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={barLabel(row)}
                    aria-pressed={row.task.id === selectedId}
                    onPress={() => select(row.task)}
                    className={cx(
                      BAR,
                      row.task.id === selectedId
                        ? BAR_SELECTED
                        : row.span
                          ? BAR_PLACED
                          : BAR_NO_DAYS,
                    )}
                    style={{
                      insetInlineStart: row.offset * DAY_WIDTH[scale],
                      width: (row.span?.days ?? 1) * DAY_WIDTH[scale],
                    }}
                  >
                    {row.off.map((run) => (
                      <View
                        key={run.offset}
                        className={BAR_OFF}
                        style={{
                          insetInlineStart: run.offset * DAY_WIDTH[scale],
                          width: run.days * DAY_WIDTH[scale],
                        }}
                      />
                    ))}
                    {row.work.map((run) => (
                      <View
                        key={run.offset}
                        className={BAR_WORK}
                        style={{
                          insetInlineStart: run.offset * DAY_WIDTH[scale],
                          width: run.days * DAY_WIDTH[scale],
                        }}
                      />
                    ))}
                    {(row.span?.days ?? 1) * DAY_WIDTH[scale] < BAR_LABEL ? null : (
                      <Text className={BAR_TITLE} numberOfLines={1}>
                        {row.task.title}
                      </Text>
                    )}
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      {selected ? (
        <View className={DETAIL_PANEL}>
          <View className={DETAIL_HEADER}>
            <Text className={DETAIL_TITLE}>{selected.task.title}</Text>
            <HozoBadge tone="accent">{effortOf(selected.task)}</HozoBadge>
            {selected.span ? (
              <HozoBadge tone="neutral">
                {say(
                  selected.span.workingDays === 1
                    ? 'hozo.ganttChart.oneWorkingDay'
                    : 'hozo.ganttChart.workingDays',
                  { count: selected.span.workingDays },
                )}
              </HozoBadge>
            ) : (
              <HozoBadge tone="danger">{say('hozo.ganttChart.noDays')}</HozoBadge>
            )}
          </View>
          <View className={DETAIL_META}>
            {selected.span ? (
              <Text className={DETAIL_FACT}>
                {say('hozo.ganttChart.factDates', {
                  start: day(selected.span.start),
                  end: day(selected.span.end),
                })}
              </Text>
            ) : null}
            {selectedName === undefined ? null : (
              <Text className={DETAIL_FACT}>
                {say('hozo.ganttChart.factAssignee', { assignee: selectedName })}
              </Text>
            )}
            {after && after.length > 0 ? (
              <Text className={DETAIL_FACT}>
                {say('hozo.ganttChart.factAfter', { titles: after.join(', ') })}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </Section>
  )
}

/**
 * The months, and under them the days or the first day of each week. Hidden
 * from a screen reader: each bar says its own dates, whole.
 */
function Axis({
  from,
  days,
  scale,
  today,
  locale,
}: {
  from: CalendarDate
  days: number
  scale: GanttScale
  today: CalendarDate
  locale: string | undefined
}) {
  const width = DAY_WIDTH[scale]
  const step = scale === 'day' ? 1 : 7
  const months = useMemo(() => ganttMonths(from, days), [from, days])
  const ticks = useMemo(
    () =>
      // A week in the month scale is as wide as its number, with nothing between two.
      scale === 'month'
        ? []
        : Array.from({ length: Math.ceil(days / step) }, (_, at): GanttHeading => {
            const offset = at * step
            return { offset, days: Math.min(step, days - offset), date: addDays(from, offset) }
          }),
    [from, days, step, scale],
  )
  const now = ganttDaysBetween(from, today)
  return (
    <>
      <View className={AXIS} aria-hidden={true}>
        {months.map((month) => (
          <View
            key={month.offset}
            className={cx(AXIS_MONTH, month.offset > 0 && AXIS_MONTH_EDGE)}
            style={{ insetInlineStart: month.offset * width, width: month.days * width }}
          >
            {month.days * width < MONTH_LABEL ? null : (
              <Text className={AXIS_MONTH_TEXT} numberOfLines={1}>
                {monthLabel(month.date, locale)}
              </Text>
            )}
          </View>
        ))}
        {ticks.map((tick) => (
          <View
            key={tick.offset}
            className={AXIS_TICK}
            style={{ insetInlineStart: tick.offset * width, width: tick.days * width }}
          >
            <Text
              className={
                now >= tick.offset && now < tick.offset + tick.days
                  ? AXIS_TODAY_TEXT
                  : AXIS_TICK_TEXT
              }
            >
              {dayNumber(tick.date, locale)}
            </Text>
          </View>
        ))}
      </View>
      {now >= 0 && now < days ? (
        <View aria-hidden={true} className={TODAY_LINE} style={{ insetInlineStart: now * width }} />
      ) : null}
    </>
  )
}

export type { HozoGanttChartProps as GanttChartProps }
export { HozoGanttChart as GanttChart }
