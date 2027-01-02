import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { CalendarDate } from '@hozo/form'
import {
  drawGanttTask,
  type GanttCapacity,
  ganttDaysOff,
  ganttEffortBetween,
  ganttMonths,
  ganttTaskSpan,
  ganttWeekdays,
  layoutGantt,
  moveGanttTask,
  resizeGanttTask,
  stepGanttTask,
} from './gantt-chart-model.ts'

const jan = (day: number): CalendarDate => ({ year: 2027, month: 1, day })
// January 2027: the 4th is a Monday, the 9th and 10th a weekend.
const fifthAway: GanttCapacity = (who, date) => ganttWeekdays(who, date) * 0.8

describe('gantt-chart-model', () => {
  it('ends a task on the day its effort is used up', () => {
    assert.deepEqual(ganttTaskSpan({ start: jan(4), effort: 4 }), {
      start: jan(4),
      end: jan(7),
      workingDays: 4,
      days: 4,
    })
  })

  it('takes longer for someone with four fifths of a day, and longer again with leave', () => {
    assert.deepEqual(ganttTaskSpan({ start: jan(4), effort: 4 }, fifthAway)?.end, jan(8))
    const withLeave: GanttCapacity = (who, date) => (date.day === 6 ? 0 : fifthAway(who, date))
    const span = ganttTaskSpan({ start: jan(4), effort: 4 }, withLeave)
    assert.deepEqual(span?.end, jan(11))
    assert.equal(span?.workingDays, 5)
    assert.equal(span?.days, 8)
  })

  it('is wider over a weekend with the same effort', () => {
    assert.equal(ganttTaskSpan({ start: jan(4), effort: 3 })?.days, 3)
    assert.equal(ganttTaskSpan({ start: jan(7), effort: 3 })?.days, 5)
  })

  it('begins on the next day worked when it is put on a day off', () => {
    assert.deepEqual(ganttTaskSpan({ start: jan(9), effort: 1 })?.start, jan(11))
  })

  it('gives a task without effort one day, and one nobody can do no days', () => {
    assert.equal(ganttTaskSpan({ start: jan(4), effort: 0 })?.days, 1)
    assert.equal(
      ganttTaskSpan({ start: jan(4), effort: 1 }, () => 0),
      null,
    )
    assert.equal(ganttTaskSpan({ start: jan(4), effort: Number.NaN })?.days, 1)
  })

  it('counts the effort under a stretch of days, whichever end comes first', () => {
    // Thursday to Tuesday.
    assert.equal(ganttEffortBetween(jan(7), jan(12)), 4)
    assert.equal(ganttEffortBetween(jan(12), jan(7)), 4)
    assert.equal(ganttEffortBetween(jan(4), jan(6), 'kei', fifthAway), 2.4)
    assert.equal(ganttEffortBetween(jan(9), jan(10)), 0)
  })

  it('gives back the days an effort was counted from', () => {
    for (let last = 4; last <= 29; last++) {
      if (ganttWeekdays(undefined, jan(last)) === 0) continue
      const effort = ganttEffortBetween(jan(4), jan(last), undefined, fifthAway)
      assert.deepEqual(ganttTaskSpan({ start: jan(4), effort }, fifthAway)?.end, jan(last))
    }
  })

  it('joins days off next to each other', () => {
    assert.deepEqual(ganttDaysOff(jan(4), 14), [
      { offset: 5, days: 2 },
      { offset: 12, days: 2 },
    ])
  })

  it('splits a bar into the days worked and the days off', () => {
    const row = layoutGantt([{ id: 'a', title: 'A', start: jan(7), effort: 7 }])?.rows[0]
    assert.deepEqual(row?.off, [{ offset: 2, days: 2 }])
    assert.deepEqual(row?.work, [
      { offset: 0, days: 2 },
      { offset: 4, days: 5 },
    ])
  })

  it('asks for the days of the person on the task', () => {
    const capacity: GanttCapacity = (who, date) =>
      who === 'away' && date.day < 11 ? 0 : ganttWeekdays(who, date)
    const layout = layoutGantt(
      [
        { id: 'a', title: 'A', start: jan(6), effort: 1, assigneeId: 'away' },
        { id: 'b', title: 'B', start: jan(6), effort: 1, assigneeId: 'here' },
      ],
      { capacity },
    )
    assert.deepEqual(
      layout?.rows.map(({ offset }) => offset),
      [7, 2],
    )
  })

  it('runs over whole weeks from the locale’s first day, and at least four', () => {
    const tasks = [{ id: 'a', title: 'A', start: jan(6), effort: 1 }]
    assert.deepEqual(layoutGantt(tasks)?.from, jan(4))
    assert.deepEqual(layoutGantt(tasks, { firstDayOfWeek: 0 })?.from, jan(3))
    assert.equal(layoutGantt(tasks)?.days, 28)
    assert.equal(layoutGantt([{ ...tasks[0]!, effort: 21 }])?.days, 35)
    assert.equal(layoutGantt(tasks, { from: jan(6), to: jan(8) })?.days, 3)
    assert.equal(layoutGantt([]), null)
  })

  it('cuts the first and last month to the days shown, over a new year', () => {
    const months = ganttMonths({ year: 2026, month: 12, day: 30 }, 40)
    assert.deepEqual(
      months.map(({ offset, days }) => [offset, days]),
      [
        [0, 2],
        [2, 31],
        [33, 7],
      ],
    )
    assert.deepEqual(months[1]?.date, jan(1))
  })

  // Monday to Wednesday.
  const task = { id: 'a', title: 'A', start: jan(4), effort: 3 }

  it('keeps the effort of a task that is moved, so its bar goes over the weekend', () => {
    assert.deepEqual(moveGanttTask(task, 3), { id: 'a', start: jan(7), effort: 3 })
    // Put down on Saturday, it begins on Monday.
    assert.deepEqual(moveGanttTask(task, 5), { id: 'a', start: jan(11), effort: 3 })
    assert.equal(moveGanttTask(task, 0), null)
    assert.equal(moveGanttTask({ ...task, start: jan(11) }, -1), null, 'back on its own Monday')
    assert.equal(
      moveGanttTask(task, 3, () => 0),
      null,
    )
  })

  it('makes the effort what fits when an end is moved', () => {
    assert.equal(resizeGanttTask(task, 'end', 2)?.effort, 5)
    assert.equal(resizeGanttTask(task, 'end', 4)?.effort, 5, 'the weekend adds nothing')
    assert.equal(resizeGanttTask(task, 'end', -9)?.effort, 1, 'the day it begins on is left')
    assert.deepEqual(resizeGanttTask(task, 'start', 1), { id: 'a', start: jan(5), effort: 2 })
    assert.deepEqual(resizeGanttTask(task, 'start', 9), { id: 'a', start: jan(6), effort: 1 })
    assert.equal(resizeGanttTask({ ...task, start: jan(11) }, 'start', -2), null)
    assert.equal(resizeGanttTask(task, 'end', 1, fifthAway)?.effort, 4)
  })

  it('keeps an effort that half fills its last day while the end stays there', () => {
    const half = { ...task, start: jan(4), effort: 4.5 }
    assert.equal(resizeGanttTask(half, 'end', 1), null, 'to Saturday')
    assert.equal(resizeGanttTask(half, 'end', 3)?.effort, 6)
  })

  it('steps to the next day worked, past the weekend', () => {
    const friday = { ...task, start: jan(8), effort: 1 }
    assert.deepEqual(stepGanttTask(friday, 'move', 1)?.start, jan(11))
    assert.deepEqual(stepGanttTask({ ...friday, start: jan(11) }, 'move', -1)?.start, jan(8))
    assert.equal(stepGanttTask(friday, 'end', 1)?.effort, 2)
    assert.equal(stepGanttTask(friday, 'end', -1), null)
  })

  it('draws a task in either direction, without its days off', () => {
    assert.deepEqual(drawGanttTask(jan(7), jan(12)), { start: jan(7), effort: 4 })
    assert.deepEqual(drawGanttTask(jan(12), jan(7)), { start: jan(7), effort: 4 })
    assert.deepEqual(drawGanttTask(jan(9), jan(12)), { start: jan(11), effort: 2 })
    assert.deepEqual(drawGanttTask(jan(9), jan(10)), { start: jan(11), effort: 1 })
    assert.equal(
      drawGanttTask(jan(4), jan(5), () => 0),
      null,
    )
  })

  it('shows days around a date when there is no task', () => {
    assert.deepEqual(layoutGantt([], { around: jan(6) })?.from, jan(4))
  })
})
