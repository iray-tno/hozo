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
 *
 * ## Whose drag it is
 *
 * A finger along a bar could mean the bar or the chart under it. So a finger
 * moves only the chosen bar, which has grips over it and at its ends, and
 * scrolls from anywhere else. A mouse has no such doubt, and takes any bar.
 * Nothing needs a drag: the chosen task has buttons, and a bar has keys.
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
import { useEffect, useMemo, useRef, useState } from 'react'
import { HozoButton } from './button.tsx'
import {
  drawGanttTask,
  type GanttCapacity,
  type GanttChange,
  type GanttHeading,
  type GanttRow,
  type GanttScale,
  type GanttTask,
  ganttDaysBetween,
  ganttMonths,
  ganttTaskSpan,
  ganttWeekdays,
  layoutGantt,
  moveGanttTask,
  resizeGanttTask,
  stepGanttTask,
} from './gantt-chart-model.ts'
import { HozoSegmentedControl } from './segmented-control.tsx'
import { HozoBadge } from './status.tsx'

export type {
  GanttCapacity,
  GanttChange,
  GanttScale,
  GanttSpan,
  GanttTask,
} from './gantt-chart-model.ts'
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
  /**
   * Called once when a task is moved, made longer or made shorter, with the new
   * start and effort of each task it changes. The chart shows the change only
   * when `tasks` has it. Without this, bars cannot be changed.
   */
  onTasksChange?: (changes: GanttChange[]) => void
  /**
   * Called when a task is drawn on the empty row under the others, or added
   * with the button, one day long. Without this there is neither.
   */
  onCreateTask?: (task: Pick<GanttTask, 'start' | 'effort'>) => void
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
/** How far a press may slip, in pixels, and still be a press. */
const DRAG_FROM = 4
/** Beside the chosen bar rather than on it, which may be one day wide. */
const GRIP_WIDTH = 24

type Touch = { nativeEvent: { pageX: number; locationX: number } }
type ResponderProps = {
  onStartShouldSetResponder: () => boolean
  onResponderGrant: (event: Touch) => boolean
  onResponderTerminationRequest: () => boolean
  onResponderMove: (event: Touch) => void
  onResponderRelease: (event: Touch) => void
  onResponderTerminate: () => void
}
const STEPS = [
  { name: 'hozo.ganttChart.earlier', what: 'move', step: -1 },
  { name: 'hozo.ganttChart.later', what: 'move', step: 1 },
  { name: 'hozo.ganttChart.shorter', what: 'end', step: -1 },
  { name: 'hozo.ganttChart.longer', what: 'end', step: 1 },
] as const
/** What a browser's key event and React Native's have in common. */
type BarKeyEvent = {
  nativeEvent: Record<'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey', boolean> & { key: string }
  preventDefault: () => void
}
type Focusable = { focus?: (options?: { focusVisible?: boolean }) => void }
type Scroller = {
  scrollTo?: (to: { x: number; y: number; left: number; animated: boolean }) => void
}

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

const START = 'absolute start-0 top-0 size-px'
// Over a bar that is not chosen, for a mouse alone: see "Whose drag it is".
const GRIP_ANY = 'absolute top-0 bottom-0 hidden cursor-grab web:pointer-fine:block'
const GRIP_CHOSEN = 'absolute top-0 bottom-0 cursor-grab web:touch-none'
const GRIP_END =
  'absolute top-0 bottom-0 flex flex-row items-center justify-center cursor-ew-resize web:touch-none'
const GRIP_MARK = 'h-5 w-1 rounded-full bg-hozo-accent web:forced-colors:bg-[Highlight]'
const ADD_ROW = 'relative h-12 cursor-crosshair web:touch-none'
const DRAWN =
  'absolute top-2 bottom-2 rounded-hozo-inset border border-dashed border-hozo-accent bg-hozo-accent-subtle'
const DRAWN_EFFORT = 'absolute top-4 px-2 text-xs font-medium text-hozo-text'
const LIST_ADD = 'flex h-12 flex-col justify-center px-3'

const DETAIL_PANEL =
  'flex flex-col gap-2 border-t border-hozo-border bg-hozo-surface-sunken px-3 py-3'
const DETAIL_HEADER = 'flex flex-row flex-wrap items-center gap-2'
const DETAIL_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const DETAIL_META = 'flex flex-row flex-wrap items-center gap-3'
const DETAIL_FACT = 'max-w-full web:wrap-anywhere text-xs text-hozo-text-muted'
const DETAIL_EDIT = 'flex flex-row flex-wrap items-center gap-2'
const SAID = 'border-t border-hozo-border bg-hozo-surface-sunken px-3 py-2'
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
  onTasksChange,
  onCreateTask,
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

  const width = DAY_WIDTH[scale]
  const now = today ?? todayLocal()

  // A plan with nothing in it still has days to draw the first task on.
  const around = onCreateTask && tasks.length === 0 ? now : undefined
  const kept = useRef<{ from: CalendarDate; days: number; scale: GanttScale } | null>(null)
  const layout = useMemo(() => {
    const place = (first = from, last = to) =>
      layoutGantt(tasks, {
        capacity,
        from: first,
        to: last,
        firstDayOfWeek: weekStart,
        atLeast: AT_LEAST[scale],
        around,
      })
    const fresh = place()
    const before = kept.current
    kept.current = fresh && { from: fresh.from, days: fresh.days, scale }
    if (!fresh || before?.scale !== scale || from || to) return fresh
    // Moving the first task would move the days under every other one, so an
    // edit does not take days away. Another plan, somewhere else, starts again.
    const ahead = ganttDaysBetween(before.from, fresh.from)
    if (ahead < 0 || ahead >= before.days) return fresh
    const days = Math.max(before.days, ahead + fresh.days)
    kept.current = { from: before.from, days, scale }
    return place(before.from, addDays(before.from, days - 1))
  }, [tasks, capacity, from, to, weekStart, scale, around])
  const names = useMemo(() => new Map(people?.map(({ id, name }) => [id, name])), [people])
  const titles = useMemo(() => new Map(tasks.map((task) => [task.id, task.title])), [tasks])

  const nameOf = (task: GanttTask) =>
    task.assigneeId === undefined ? undefined : names.get(task.assigneeId)
  const effortOf = (task: Pick<GanttTask, 'effort'>) =>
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

  const choose = (task: GanttTask | null) => {
    if (selectedTaskId === undefined) setOwnSelectedId(task?.id ?? null)
    onSelectTask?.(task)
  }
  const select = (task: GanttTask) => choose(selectedId === task.id ? null : task)

  // What a drag would do if it were let go. The app hears once, then.
  const [draft, setDraft] = useState<GanttChange | null>(null)
  const [drawn, setDrawn] = useState<Pick<GanttTask, 'start' | 'effort'> | null>(null)
  const grab = useRef<{ x: number; moved: boolean } | null>(null)
  // The platforms have no question in common for the direction of writing, but
  // both say where a box at the start of the line came to be.
  const rtl = useRef(false)
  const scroller = useRef<Scroller | null>(null)
  const room = useRef({ view: 0, known: false, opened: false })
  const bars = useRef(new Map<string, Focusable>())

  /** Once, when there is a chart to scroll: a plan begun months ago opens at today. */
  const open = () => {
    const { view, known, opened } = room.current
    if (!layout || !known || view === 0 || opened) return
    room.current.opened = true
    const at = ganttDaysBetween(layout.from, now) * width
    if (at < (view * 2) / 3 || at >= layout.days * width) return
    const left = Math.round(at - view / 3)
    // From the right, a browser counts down from 0, and React Native from the left all the same.
    const x = rtl.current ? layout.days * width - view - left : left
    scroller.current?.scrollTo?.({ x, y: 0, left: rtl.current ? -left : left, animated: false })
  }

  const rows = layout?.rows.map((row) => {
    if (draft?.id !== row.task.id) return row
    const moved = layoutGantt([{ ...row.task, ...draft }], { capacity, from: layout.from })
    return moved?.rows[0] ?? row
  })
  const selected = rows?.find(({ task }) => task.id === selectedId)

  const commit = (change: GanttChange | null, task: GanttTask) => {
    if (!change) return
    if (selectedId !== task.id) choose({ ...task, ...change })
    changed.current = task.id
    onTasksChange?.([change])
  }
  // Said when `tasks` has the change, and as it then is: the app may refuse it or alter it.
  const changed = useRef<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  // biome-ignore lint/correctness/useExhaustiveDependencies: for new tasks alone, not for each render
  useEffect(() => {
    const row = layout?.rows.find(({ task }) => task.id === changed.current)
    changed.current = null
    if (row) setAnnouncement(barLabel(row))
  }, [tasks])

  /** The responder props of a pointer that goes some days along the chart. */
  const dragProps = (move: (days: number) => void, end: (days: number, moved: boolean) => void) => {
    // By the page and not the element, which moves with the pointer.
    const daysTo = ({ nativeEvent: { pageX } }: Touch) => {
      const start = grab.current
      if (!start) return 0
      const dx = pageX - start.x
      start.moved ||= Math.abs(dx) >= DRAG_FROM
      return start.moved ? Math.round(((rtl.current ? -1 : 1) * dx) / width) : 0
    }
    const clear = () => {
      grab.current = null
      setDraft(null)
      setDrawn(null)
    }
    return {
      onStartShouldSetResponder: () => true,
      onResponderGrant: ({ nativeEvent: { pageX } }: Touch) => {
        grab.current = { x: pageX, moved: false }
        // To React Native: the scroll view around this one does not take it either.
        return true
      },
      onResponderTerminationRequest: () => false,
      onResponderMove: (event: Touch) => {
        const days = daysTo(event)
        if (grab.current?.moved) move(days)
      },
      onResponderRelease: (event: Touch) => {
        const days = daysTo(event)
        const moved = grab.current?.moved ?? false
        clear()
        end(days, moved)
      },
      onResponderTerminate: clear,
    }
  }

  /** A drag that changes `row`, which is where it was when the finger went down. */
  const edit = (row: GanttRow, change: (days: number) => GanttChange | null) =>
    dragProps(
      (days) => setDraft(change(days)),
      (days, moved) => {
        if (moved) commit(change(days), row.task)
        else select(row.task)
        // The grip is what was pressed, and the keys are the bar's.
        bars.current.get(row.task.id)?.focus?.({ focusVisible: false })
      },
    )
  /** Not off the start of the chart, where it could not be seen or taken again. */
  const moveRow = (row: GanttRow, days: number) =>
    moveGanttTask(row.task, Math.max(days, -row.offset), capacity)

  const onBarKey = (event: BarKeyEvent, { task }: GanttRow) => {
    const { key, altKey, ctrlKey, metaKey, shiftKey } = event.nativeEvent
    if (altKey || ctrlKey || metaKey || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return
    // The chart would scroll as well.
    event.preventDefault()
    const step = (key === 'ArrowRight') === rtl.current ? -1 : 1
    commit(stepGanttTask(task, shiftKey ? 'end' : 'move', step, capacity), task)
  }

  const drawnFrom = useRef(0)
  const drawTo = (days: number) => {
    if (!layout) return null
    const at = Math.min(Math.max(drawnFrom.current + days, 0), layout.days - 1)
    return drawGanttTask(
      addDays(layout.from, drawnFrom.current),
      addDays(layout.from, at),
      capacity,
    )
  }
  const draw = dragProps(
    (days) => setDrawn(drawTo(days)),
    (days) => {
      const task = drawTo(days)
      if (task) onCreateTask?.(task)
    },
  )
  const add = () => {
    if (!layout) return
    const at = ganttDaysBetween(layout.from, now)
    const day = at >= 0 && at < layout.days ? now : layout.from
    const task = drawGanttTask(day, day, capacity)
    if (task) onCreateTask?.(task)
  }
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
        <View className={HEADER_LEFT}>
          {onCreateTask && layout ? (
            <HozoButton size="sm" tone="neutral" onPress={add}>
              {say('hozo.ganttChart.addTask')}
            </HozoButton>
          ) : null}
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
      </View>

      {!layout || !rows || (tasks.length === 0 && !onCreateTask) ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.ganttChart.empty')}</Text>
      ) : (
        <View className={BODY}>
          <View className={LIST} aria-hidden={true}>
            <View className={LIST_HEAD}>
              <Text className={LIST_HEAD_TEXT}>{say('hozo.ganttChart.task')}</Text>
            </View>
            {rows.map(({ task }) => {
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
            {onCreateTask ? (
              <View className={LIST_ADD}>
                <Text className={LIST_PERSON}>{say('hozo.ganttChart.addHint')}</Text>
              </View>
            ) : null}
          </View>

          <ScrollView
            horizontal
            className={SCROLLER}
            ref={(node: unknown) => {
              scroller.current = node as Scroller | null
            }}
            onLayout={(event) => {
              room.current.view = event.nativeEvent.layout.width
              open()
            }}
          >
            <View className={CHART} style={{ width: layout.days * width }}>
              <View
                className={START}
                aria-hidden={true}
                pointerEvents="none"
                onLayout={(event) => {
                  rtl.current = event.nativeEvent.layout.x > 1
                  room.current.known = true
                  open()
                }}
              />
              <Axis
                from={layout.from}
                days={layout.days}
                scale={scale}
                today={now}
                locale={locale}
              />
              {layout.off.map((run) => (
                <View
                  key={run.offset}
                  aria-hidden={true}
                  className={DAYS_OFF}
                  style={{
                    insetInlineStart: run.offset * width,
                    width: run.days * width,
                  }}
                />
              ))}
              {rows.map((row, at) => (
                <View key={row.task.id} className={ROW}>
                  <Pressable
                    ref={(node: unknown) => {
                      if (node) bars.current.set(row.task.id, node as Focusable)
                      else bars.current.delete(row.task.id)
                    }}
                    onKeyDown={
                      onTasksChange
                        ? (event: unknown) => onBarKey(event as BarKeyEvent, row)
                        : undefined
                    }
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
                      insetInlineStart: row.offset * width,
                      width: (row.span?.days ?? 1) * width,
                    }}
                  >
                    {row.off.map((run) => (
                      <View
                        key={run.offset}
                        className={BAR_OFF}
                        style={{
                          insetInlineStart: run.offset * width,
                          width: run.days * width,
                        }}
                      />
                    ))}
                    {row.work.map((run) => (
                      <View
                        key={run.offset}
                        className={BAR_WORK}
                        style={{
                          insetInlineStart: run.offset * width,
                          width: run.days * width,
                        }}
                      />
                    ))}
                    {(row.span?.days ?? 1) * width < BAR_LABEL ? null : (
                      <Text className={BAR_TITLE} numberOfLines={1}>
                        {row.task.title}
                      </Text>
                    )}
                  </Pressable>
                  {onTasksChange && row.span ? (
                    <Grips
                      row={row}
                      total={layout.days * width}
                      width={width}
                      chosen={row.task.id === selectedId}
                      // From where the task is, not from where this drag has it.
                      grip={(change) => edit(layout.rows[at] ?? row, change)}
                      move={(days) => moveRow(layout.rows[at] ?? row, days)}
                      resize={(edge, days) =>
                        resizeGanttTask((layout.rows[at] ?? row).task, edge, days, capacity)
                      }
                    />
                  ) : null}
                </View>
              ))}
              {onCreateTask ? (
                <View
                  {...draw}
                  className={ADD_ROW}
                  aria-hidden={true}
                  onResponderGrant={(event: Touch) => {
                    const { locationX } = event.nativeEvent
                    const along = rtl.current ? layout.days * width - locationX : locationX
                    drawnFrom.current = Math.floor(along / width)
                    return draw.onResponderGrant(event)
                  }}
                >
                  {drawn ? (
                    <Drawn
                      task={drawn}
                      from={layout.from}
                      width={width}
                      capacity={capacity}
                      effort={effortOf(drawn)}
                    />
                  ) : null}
                </View>
              ) : null}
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
          {onTasksChange && selected.span ? (
            <View
              className={DETAIL_EDIT}
              role="group"
              accessibilityLabel={say('hozo.ganttChart.editGroup', { title: selected.task.title })}
            >
              {STEPS.map(({ name, what, step }) => {
                const change = stepGanttTask(selected.task, what, step, capacity)
                return (
                  <HozoButton
                    key={name}
                    size="sm"
                    tone="neutral"
                    disabled={!change}
                    onPress={() => commit(change, selected.task)}
                  >
                    {say(name)}
                  </HozoButton>
                )
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Always here: a reader watches it for changes, and one that arrives with
          its first message in it may not be read. */}
      <View role="status" aria-live="polite">
        {announcement ? (
          <View className={SAID}>
            <Text className={DETAIL_FACT}>{announcement}</Text>
          </View>
        ) : null}
      </View>
    </Section>
  )
}

/** What a pointer takes hold of. Over the bar, which is what has the name and the keys. */
function Grips({
  row,
  width,
  total,
  chosen,
  grip,
  move,
  resize,
}: {
  row: GanttRow
  width: number
  total: number
  chosen: boolean
  grip: (change: (days: number) => GanttChange | null) => ResponderProps
  move: (days: number) => GanttChange | null
  resize: (edge: 'start' | 'end', days: number) => GanttChange | null
}) {
  const start = row.offset * width
  const end = start + (row.span?.days ?? 1) * width
  const over = { insetInlineStart: start, width: end - start }
  return (
    <>
      {chosen ? (
        <View {...grip(move)} className={GRIP_CHOSEN} style={over} />
      ) : (
        <View {...grip(move)} className={GRIP_ANY} style={over} />
      )}
      {chosen ? (
        <>
          <View
            {...grip((days) => resize('start', days))}
            className={GRIP_END}
            // Inside the bar where there is nothing beside it.
            style={{ insetInlineStart: Math.max(0, start - GRIP_WIDTH), width: GRIP_WIDTH }}
          >
            <View className={GRIP_MARK} />
          </View>
          <View
            {...grip((days) => resize('end', days))}
            className={GRIP_END}
            style={{ insetInlineStart: Math.min(total - GRIP_WIDTH, end), width: GRIP_WIDTH }}
          >
            <View className={GRIP_MARK} />
          </View>
        </>
      ) : null}
    </>
  )
}

/** A task while it is being drawn, with the effort it would have. */
function Drawn({
  task,
  from,
  width,
  capacity,
  effort,
}: {
  task: Pick<GanttTask, 'start' | 'effort'>
  from: CalendarDate
  width: number
  capacity: GanttCapacity | undefined
  effort: string
}) {
  const days = ganttTaskSpan(task, capacity)?.days ?? 1
  const insetInlineStart = ganttDaysBetween(from, task.start) * width
  return (
    <>
      <View
        className={DRAWN}
        pointerEvents="none"
        style={{ insetInlineStart, width: days * width }}
      />
      {/* Beside the box and not in it, which may be too narrow for the words. */}
      <Text className={DRAWN_EFFORT} style={{ insetInlineStart }}>
        {effort}
      </Text>
    </>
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
