/**
 * Pure layout and availability model for `ResourceScheduler` (#3192).
 *
 * Computes deterministic overlap lanes, conflict flags, time-axis ticks, and
 * selectable free slots across resources over a shared minute-of-day window.
 */

export interface ScheduleResource {
  id: string
  name: string
  subtitle?: string
}

export type ScheduleBookingTone = 'accent' | 'neutral' | 'danger' | 'warn'

export interface ScheduleBooking {
  id: string
  resourceId: string
  title: string
  /** Start time in minutes from midnight (0..1440). */
  startMin: number
  /** End time in minutes from midnight (must be > `startMin`). */
  endMin: number
  assignee?: string
  tone?: ScheduleBookingTone
  detail?: string
}

export interface PlacedScheduleBooking {
  booking: ScheduleBooking
  /** Zero-based vertical stack lane within the resource row. */
  lane: number
  /** True when this booking overlaps at least one other booking on the same resource. */
  overlapping: boolean
  clampedStartMin: number
  clampedEndMin: number
  leftPct: number
  widthPct: number
}

export interface FreeTimeSlot {
  resourceId: string
  startMin: number
  endMin: number
}

export interface ResourceScheduleRow {
  resource: ScheduleResource
  bookings: PlacedScheduleBooking[]
  laneCount: number
  conflictCount: number
  freeSlots: FreeTimeSlot[]
}

export interface ScheduleLayoutOptions {
  /** Window start in minutes from midnight. Defaults to `540` (09:00). */
  startMin?: number
  /** Window end in minutes from midnight. Defaults to `1020` (17:00). */
  endMin?: number
  /** Length of a free slot in minutes, at least `5`. Defaults to `60`. */
  stepMin?: number
}

export interface ScheduleLayout {
  startMin: number
  endMin: number
  stepMin: number
  ticks: number[]
  rows: ResourceScheduleRow[]
  totalBookings: number
  conflictCount: number
  freeSlotCount: number
}

const DEFAULT_START_MIN = 9 * 60
const DEFAULT_END_MIN = 17 * 60
const DEFAULT_STEP_MIN = 60
const MIN_STEP_MIN = 5
/** As many times as fit above the narrowest timeline. */
const MAX_TICKS = 10
const MIN_BAR_PCT = 4

export function formatScheduleTime(minutes: number): string {
  const safe = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0
  const hours = Math.floor(safe / 60) % 24
  const mins = safe % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

export function formatScheduleRange(startMin: number, endMin: number): string {
  return `${formatScheduleTime(startMin)}–${formatScheduleTime(endMin)}`
}

export function bookingsOverlap(
  a: { startMin: number; endMin: number },
  b: { startMin: number; endMin: number },
): boolean {
  return a.startMin < b.endMin && b.startMin < a.endMin
}

export function computeFreeSlots(
  resourceId: string,
  bookings: readonly ScheduleBooking[],
  startMin: number,
  endMin: number,
  stepMin: number,
): FreeTimeSlot[] {
  if (endMin <= startMin || stepMin <= 0) return []
  const relevant = bookings.filter(
    (b) =>
      b.resourceId === resourceId &&
      b.endMin > b.startMin &&
      b.endMin > startMin &&
      b.startMin < endMin,
  )
  const slots: FreeTimeSlot[] = []
  for (let t = startMin; t + stepMin <= endMin; t += stepMin) {
    const candidate = { startMin: t, endMin: t + stepMin }
    const blocked = relevant.some((b) => bookingsOverlap(candidate, b))
    if (!blocked) {
      slots.push({ resourceId, startMin: t, endMin: t + stepMin })
    }
  }
  return slots
}

export function layoutResourceSchedule(
  resources: readonly ScheduleResource[],
  bookings: readonly ScheduleBooking[],
  options: ScheduleLayoutOptions = {},
): ScheduleLayout {
  const startMin = Number.isFinite(options.startMin)
    ? Math.max(0, Math.floor(options.startMin as number))
    : DEFAULT_START_MIN
  const rawEnd = Number.isFinite(options.endMin)
    ? Math.floor(options.endMin as number)
    : DEFAULT_END_MIN
  const endMin = rawEnd > startMin ? rawEnd : startMin + 60
  const stepMin =
    Number.isFinite(options.stepMin) && (options.stepMin as number) > 0
      ? Math.max(MIN_STEP_MIN, Math.floor(options.stepMin as number))
      : DEFAULT_STEP_MIN

  const span = endMin - startMin
  const ticks: number[] = []
  const tickMin = stepMin * Math.max(1, Math.ceil(span / stepMin / (MAX_TICKS - 1)))
  for (let t = startMin; t <= endMin; t += tickMin) {
    ticks.push(t)
  }
  if (ticks[ticks.length - 1] !== endMin) {
    ticks.push(endMin)
  }

  let totalBookings = 0
  let conflictCount = 0
  let freeSlotCount = 0

  const rows: ResourceScheduleRow[] = resources.map((resource) => {
    const matching = bookings
      .filter(
        (b) =>
          b.resourceId === resource.id &&
          Number.isFinite(b.startMin) &&
          Number.isFinite(b.endMin) &&
          b.endMin > b.startMin &&
          b.endMin > startMin &&
          b.startMin < endMin,
      )
      .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin || a.id.localeCompare(b.id))

    const laneEnds: number[] = []
    const placed: PlacedScheduleBooking[] = matching.map((booking) => {
      const clampedStartMin = Math.max(startMin, booking.startMin)
      const clampedEndMin = Math.min(endMin, booking.endMin)

      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= clampedStartMin)
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(clampedEndMin)
      } else {
        laneEnds[lane] = clampedEndMin
      }

      const overlapping = matching.some(
        (other) => other.id !== booking.id && bookingsOverlap(booking, other),
      )
      const rawLeft = ((clampedStartMin - startMin) / span) * 100
      const rawWidth = ((clampedEndMin - clampedStartMin) / span) * 100
      const widthPct = Math.min(100 - rawLeft, Math.max(MIN_BAR_PCT, rawWidth))

      return {
        booking,
        lane,
        overlapping,
        clampedStartMin,
        clampedEndMin,
        leftPct: Number(rawLeft.toFixed(2)),
        widthPct: Number(widthPct.toFixed(2)),
      }
    })

    const rowConflicts = placed.filter((item) => item.overlapping).length
    const freeSlots = computeFreeSlots(resource.id, matching, startMin, endMin, stepMin)

    totalBookings += placed.length
    conflictCount += rowConflicts
    freeSlotCount += freeSlots.length

    return {
      resource,
      bookings: placed,
      laneCount: Math.max(1, laneEnds.length),
      conflictCount: rowConflicts,
      freeSlots,
    }
  })

  return {
    startMin,
    endMin,
    stepMin,
    ticks,
    rows,
    totalBookings,
    conflictCount,
    freeSlotCount,
  }
}
