/**
 * The arithmetic of `GanttChart` (#3345): effort into days, and days into a
 * place on the chart.
 *
 * A task keeps its effort, and its end is worked out from it. So the same
 * task is wider over a weekend, and wider for someone who has less of each day
 * to give, without anything stored about it changing.
 */

import {
  addDays,
  type CalendarDate,
  compareDates,
  toTimestamp,
  type Weekday,
  weekdayOf,
} from '@hozo/form'

export interface GanttTask {
  id: string
  title: string
  /** The day the work may begin. A day off moves the bar to the next day worked. */
  start: CalendarDate
  /** Person-days. `0.5` is half a day of one person. */
  effort: number
  /** Whose days the work takes. Passed to `capacity`. */
  assigneeId?: string
  /** Tasks that have to end before this one begins. */
  dependsOn?: readonly string[]
}

/**
 * The share of a day someone has for this work: `1` for a whole day, `0.8`
 * beside routine work that takes a fifth of it, `0` for a day off.
 * `assigneeId` is `undefined` for a task with nobody on it, and for the
 * shading behind the whole chart.
 */
export type GanttCapacity = (assigneeId: string | undefined, date: CalendarDate) => number

export type GanttScale = 'day' | 'week' | 'month'

export interface GanttSpan {
  /** The first day worked. */
  start: CalendarDate
  /** The last day worked, itself included. */
  end: CalendarDate
  /** Days from `start` to `end` that have a share in them. */
  workingDays: number
  /** Days from `start` to `end`, days off included. */
  days: number
}

/** How far to look for days to work in. A calendar with none must not hang the app. */
const LONGEST = 3660
// 0.8 five times is 4 only to within a rounding.
const CLOSE = 1e-9
const DAY_MS = 86_400_000

/** Monday to Friday whole, the weekend off. What a chart uses without a `capacity`. */
export const ganttWeekdays: GanttCapacity = (_assigneeId, date) => {
  const day = weekdayOf(date)
  return day === 0 || day === 6 ? 0 : 1
}

function shareOf(capacity: GanttCapacity, assigneeId: string | undefined, date: CalendarDate) {
  const share = capacity(assigneeId, date)
  return share > 0 ? share : 0
}

/** Days from one date to another. Negative when `to` is earlier. */
export function ganttDaysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toTimestamp(to) - toTimestamp(from)) / DAY_MS)
}

/**
 * The days a task takes, or `null` when its person has no day to give it in
 * the next ten years. A task without effort takes the first day worked.
 */
export function ganttTaskSpan(
  task: Pick<GanttTask, 'start' | 'effort' | 'assigneeId'>,
  capacity: GanttCapacity = ganttWeekdays,
): GanttSpan | null {
  let left = task.effort
  let start: CalendarDate | null = null
  let workingDays = 0
  let date = task.start
  for (let at = 0; at < LONGEST; at++) {
    const share = shareOf(capacity, task.assigneeId, date)
    if (share > 0) {
      start ??= date
      workingDays += 1
      left -= share
      if (!(left > CLOSE))
        return { start, end: date, workingDays, days: ganttDaysBetween(start, date) + 1 }
    }
    date = addDays(date, 1)
  }
  return null
}

/** The effort that fits from one day to another, both included, in either order. */
export function ganttEffortBetween(
  one: CalendarDate,
  other: CalendarDate,
  assigneeId?: string,
  capacity: GanttCapacity = ganttWeekdays,
): number {
  const from = compareDates(one, other) <= 0 ? one : other
  const days = Math.abs(ganttDaysBetween(one, other)) + 1
  let effort = 0
  for (let at = 0; at < days; at++) effort += shareOf(capacity, assigneeId, addDays(from, at))
  // 0.8 + 0.8 + 0.8 is 2.4000000000000004, which would be read out.
  return Math.round(effort * 1e6) / 1e6
}

/** A run of days off, in days from the start of whatever it is in. */
export interface GanttRun {
  offset: number
  days: number
}

/** The days off from a day on, as runs, so that a weekend is one box and not two. */
export function ganttDaysOff(
  from: CalendarDate,
  days: number,
  assigneeId?: string,
  capacity: GanttCapacity = ganttWeekdays,
): GanttRun[] {
  const runs: GanttRun[] = []
  for (let at = 0; at < days; at++) {
    if (shareOf(capacity, assigneeId, addDays(from, at)) > 0) continue
    const last = runs.at(-1)
    if (last && last.offset + last.days === at) last.days += 1
    else runs.push({ offset: at, days: 1 })
  }
  return runs
}

/** What is between the runs. */
export function ganttRunsBetween(runs: readonly GanttRun[], days: number): GanttRun[] {
  const between: GanttRun[] = []
  let at = 0
  for (const run of runs) {
    if (run.offset > at) between.push({ offset: at, days: run.offset - at })
    at = run.offset + run.days
  }
  if (days > at) between.push({ offset: at, days: days - at })
  return between
}

export interface GanttRow {
  task: GanttTask
  /** `null` when no day could be found for it. */
  span: GanttSpan | null
  /** Days from the chart's first day to the bar. */
  offset: number
  /** Days off inside the bar, from its start. */
  off: GanttRun[]
  /** Days worked inside the bar, from its start. */
  work: GanttRun[]
}

export interface GanttLayout {
  from: CalendarDate
  days: number
  rows: GanttRow[]
  /** Days off behind every row. */
  off: GanttRun[]
}

/** Places the tasks. The chart runs over whole weeks, from the first task to the last. */
export function layoutGantt(
  tasks: readonly GanttTask[],
  options: {
    capacity?: GanttCapacity
    from?: CalendarDate
    to?: CalendarDate
    firstDayOfWeek?: Weekday
    /** The fewest days shown without a `to`. */
    atLeast?: number
    /** A day to show when there is no task and no `from`. */
    around?: CalendarDate
  } = {},
): GanttLayout | null {
  const { capacity = ganttWeekdays, firstDayOfWeek = 1, atLeast = 28 } = options
  const placed = tasks.map((task) => ({ task, span: ganttTaskSpan(task, capacity) }))
  const starts = placed.map(({ task, span }) => span?.start ?? task.start)
  const ends = placed.map(({ task, span }) => span?.end ?? task.start)
  const first =
    options.from ??
    starts.reduce((a, b) => (compareDates(b, a) < 0 ? b : a), starts[0] as CalendarDate) ??
    options.around
  if (!first) return null
  const last = options.to ?? ends.reduce((a, b) => (compareDates(b, a) > 0 ? b : a), first)
  const from = options.from ?? addDays(first, -((weekdayOf(first) - firstDayOfWeek + 7) % 7))
  const needed = ganttDaysBetween(from, last) + 1
  const days = options.to ? Math.max(1, needed) : Math.max(atLeast, Math.ceil(needed / 7) * 7)
  return {
    from,
    days,
    off: ganttDaysOff(from, days, undefined, capacity),
    rows: placed.map(({ task, span }) => {
      const off = span ? ganttDaysOff(span.start, span.days, task.assigneeId, capacity) : []
      return {
        task,
        span,
        offset: ganttDaysBetween(from, span?.start ?? task.start),
        off,
        work: span ? ganttRunsBetween(off, span.days) : [],
      }
    }),
  }
}

/** A heading over some days of the chart. */
export interface GanttHeading extends GanttRun {
  /** The first day under it. */
  date: CalendarDate
}

/** The months over the chart, the first and last cut to what shows of them. */
export function ganttMonths(from: CalendarDate, days: number): GanttHeading[] {
  const months: GanttHeading[] = []
  let at = 0
  while (at < days) {
    const date = addDays(from, at)
    const next =
      date.month === 12
        ? { year: date.year + 1, month: 1, day: 1 }
        : { year: date.year, month: date.month + 1, day: 1 }
    const length = Math.min(ganttDaysBetween(date, next), days - at)
    months.push({ date, offset: at, days: length })
    at += length
  }
  return months
}

/** What an edit does to one task. */
export interface GanttChange {
  id: string
  start: CalendarDate
  effort: number
}

function nextWorked(
  from: CalendarDate,
  step: 1 | -1,
  assigneeId: string | undefined,
  capacity: GanttCapacity,
): CalendarDate | null {
  let date = from
  for (let at = 0; at < LONGEST; at++) {
    date = addDays(date, step)
    if (shareOf(capacity, assigneeId, date) > 0) return date
  }
  return null
}

const same = (task: GanttTask, span: GanttSpan, next: GanttChange) =>
  next.effort === task.effort && compareDates(next.start, span.start) === 0 ? null : next

/**
 * The task some days later, or earlier. The effort stays, so the bar's width
 * may not. `null` when it comes down where it was.
 */
export function moveGanttTask(
  task: GanttTask,
  days: number,
  capacity: GanttCapacity = ganttWeekdays,
): GanttChange | null {
  const span = ganttTaskSpan(task, capacity)
  if (!span || days === 0) return null
  const start = addDays(span.start, days)
  const moved = ganttTaskSpan({ ...task, start }, capacity)
  // Put on a day off, it begins where it is drawn, not on the day off.
  return moved && same(task, span, { id: task.id, start: moved.start, effort: task.effort })
}

/**
 * The task with one end some days later, or earlier. The other end stays and
 * the effort becomes what fits between them, at least the one day left.
 */
export function resizeGanttTask(
  task: GanttTask,
  edge: 'start' | 'end',
  days: number,
  capacity: GanttCapacity = ganttWeekdays,
): GanttChange | null {
  const span = ganttTaskSpan(task, capacity)
  if (!span || days === 0) return null
  let { start, end } = span
  if (edge === 'end') {
    end = addDays(end, days)
    if (compareDates(end, start) < 0) end = start
  } else {
    start = addDays(start, days)
    if (compareDates(start, end) > 0) start = end
    // Over a day off, the end that moved is the next day worked.
    else start = ganttTaskSpan({ ...task, start, effort: 0 }, capacity)?.start ?? start
  }
  const effort = ganttEffortBetween(start, end, task.assigneeId, capacity)
  // Nothing was crossed but days off, so an effort that only half fills its last day is kept.
  if (effort === ganttEffortBetween(span.start, span.end, task.assigneeId, capacity)) return null
  return same(task, span, { id: task.id, start, effort })
}

/** One step for a key or a button: to the next day worked, past any days off. */
export function stepGanttTask(
  task: GanttTask,
  what: 'move' | 'end',
  step: 1 | -1,
  capacity: GanttCapacity = ganttWeekdays,
): GanttChange | null {
  const span = ganttTaskSpan(task, capacity)
  if (!span) return null
  const from = what === 'move' ? span.start : span.end
  const to = nextWorked(from, step, task.assigneeId, capacity)
  if (!to) return null
  const days = ganttDaysBetween(from, to)
  return what === 'move'
    ? moveGanttTask(task, days, capacity)
    : resizeGanttTask(task, 'end', days, capacity)
}

/**
 * The task drawn by a drag from one day to another. Over days off alone it is
 * one day, the next one worked.
 */
export function drawGanttTask(
  one: CalendarDate,
  other: CalendarDate,
  capacity: GanttCapacity = ganttWeekdays,
): Pick<GanttTask, 'start' | 'effort'> | null {
  const from = compareDates(one, other) <= 0 ? one : other
  const to = from === one ? other : one
  const first = ganttTaskSpan({ start: from, effort: 0 }, capacity)
  if (!first) return null
  const { start } = first
  const end = compareDates(start, to) > 0 ? start : to
  return { start, effort: ganttEffortBetween(start, end, undefined, capacity) }
}
