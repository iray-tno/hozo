import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  bookingsOverlap,
  computeFreeSlots,
  formatScheduleRange,
  formatScheduleTime,
  layoutResourceSchedule,
  type ScheduleBooking,
  type ScheduleResource,
} from './resource-scheduler-model.ts'

describe('resource-scheduler-model', () => {
  it('formats minute-of-day timestamps and ranges', () => {
    assert.equal(formatScheduleTime(0), '00:00')
    assert.equal(formatScheduleTime(540), '09:00')
    assert.equal(formatScheduleTime(585), '09:45')
    assert.equal(formatScheduleRange(540, 630), '09:00–10:30')
  })

  it('detects strict overlaps without flagging back-to-back bookings', () => {
    assert.equal(
      bookingsOverlap({ startMin: 540, endMin: 600 }, { startMin: 600, endMin: 660 }),
      false,
    )
    assert.equal(
      bookingsOverlap({ startMin: 540, endMin: 630 }, { startMin: 600, endMin: 660 }),
      true,
    )
  })

  it('assigns stacked lanes for overlapping bookings and computes free slots', () => {
    const resources: ScheduleResource[] = [
      { id: 'room-a', name: 'Studio A', subtitle: '4 seats' },
      { id: 'room-b', name: 'CNC Mill', subtitle: 'Bay 2' },
    ]
    const bookings: ScheduleBooking[] = [
      { id: 'b1', resourceId: 'room-a', title: 'Design critique', startMin: 540, endMin: 630 },
      { id: 'b2', resourceId: 'room-a', title: 'User interview', startMin: 600, endMin: 660 },
      { id: 'b3', resourceId: 'room-a', title: 'Retro', startMin: 660, endMin: 720 },
      { id: 'b4', resourceId: 'room-b', title: 'Calibration', startMin: 600, endMin: 660 },
    ]

    const layout = layoutResourceSchedule(resources, bookings, {
      startMin: 540,
      endMin: 780,
      stepMin: 60,
    })

    assert.deepEqual(layout.ticks, [540, 600, 660, 720, 780])
    assert.equal(layout.totalBookings, 4)
    assert.equal(layout.conflictCount, 2)

    const roomA = layout.rows[0]
    assert.ok(roomA)
    assert.equal(roomA.laneCount, 2)
    assert.equal(roomA.conflictCount, 2)
    assert.equal(roomA.bookings[0]?.lane, 0)
    assert.equal(roomA.bookings[0]?.overlapping, true)
    assert.equal(roomA.bookings[1]?.lane, 1)
    assert.equal(roomA.bookings[1]?.overlapping, true)
    assert.equal(roomA.bookings[2]?.lane, 0)
    assert.equal(roomA.bookings[2]?.overlapping, false)
    // 09-10 booked, 10-11 booked, 11-12 booked, 12-13 free.
    assert.deepEqual(roomA.freeSlots, [{ resourceId: 'room-a', startMin: 720, endMin: 780 }])

    const roomB = layout.rows[1]
    assert.ok(roomB)
    assert.equal(roomB.laneCount, 1)
    assert.equal(roomB.conflictCount, 0)
    // 09-10, 11-12, 12-13 free.
    assert.deepEqual(roomB.freeSlots, [
      { resourceId: 'room-b', startMin: 540, endMin: 600 },
      { resourceId: 'room-b', startMin: 660, endMin: 720 },
      { resourceId: 'room-b', startMin: 720, endMin: 780 },
    ])
    assert.equal(layout.freeSlotCount, 4)
  })

  it('clamps bookings crossing the visible window and ignores out-of-range or inverted bookings', () => {
    const resources: ScheduleResource[] = [{ id: 'r1', name: 'Desk 1' }]
    const bookings: ScheduleBooking[] = [
      { id: 'early', resourceId: 'r1', title: 'Early overlap', startMin: 480, endMin: 600 },
      { id: 'outside', resourceId: 'r1', title: 'After hours', startMin: 900, endMin: 960 },
      { id: 'invalid', resourceId: 'r1', title: 'Zero length', startMin: 600, endMin: 600 },
    ]
    const layout = layoutResourceSchedule(resources, bookings, {
      startMin: 540,
      endMin: 720,
      stepMin: 60,
    })

    assert.equal(layout.totalBookings, 1)
    const placed = layout.rows[0]?.bookings[0]
    assert.ok(placed)
    assert.equal(placed.clampedStartMin, 540)
    assert.equal(placed.clampedEndMin, 600)
    assert.equal(placed.leftPct, 0)
    assert.equal(placed.widthPct, 33.33)
  })

  it('computes free slots cleanly when there are no bookings', () => {
    const slots = computeFreeSlots('r1', [], 540, 660, 30)
    assert.equal(slots.length, 4)
    assert.deepEqual(slots[0], { resourceId: 'r1', startMin: 540, endMin: 570 })
    assert.deepEqual(slots[3], { resourceId: 'r1', startMin: 630, endMin: 660 })
  })

  it('keeps a step shorter than an hour, with no more times than fit above it', () => {
    const at = (stepMin: number) =>
      layoutResourceSchedule([{ id: 'r', name: 'R' }], [], { stepMin })
    assert.equal(at(10).stepMin, 10)
    assert.equal(at(10).freeSlotCount, 48)
    assert.ok(at(10).ticks.length <= 11)
    assert.equal(at(1).stepMin, 5)
    assert.equal(at(0).stepMin, 60)
  })
})
