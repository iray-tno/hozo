// Pure date, step, and detent conversion utilities shared by the iOS SwiftUI
// and Android Jetpack Compose `@expo/ui@58.2.1` selective control adapters.

import type { PresentationDetent } from '@expo/ui/swift-ui/modifiers'
import type { HozoNativeControlDate } from '@hozo/behaviors'

/**
 * Converts a Hozo civil date into a UTC-noon `Date` so local timezone offsets
 * (UTC-12 to UTC+12) never shift the calendar day when passed across the native
 * bridge to SwiftUI `DatePicker` or Material 3 `DatePickerDialog`.
 */
export function calendarDateToJsDate(date: HozoNativeControlDate): Date {
  return new Date(Date.UTC(date.year, date.month - 1, date.day, 12, 0, 0))
}

/** Extracts a Hozo civil date using UTC fields matching `calendarDateToJsDate`. */
export function jsDateToCalendarDate(date: Date): HozoNativeControlDate {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  }
}

/** Formats a Hozo civil date as an ISO 8601 UTC midnight string for Material 3 `DatePickerDialog.initialDate`. */
export function calendarDateToIsoDate(date: HozoNativeControlDate): string {
  const y = String(date.year).padStart(4, '0')
  const m = String(date.month).padStart(2, '0')
  const d = String(date.day).padStart(2, '0')
  return `${y}-${m}-${d}T00:00:00.000Z`
}

/**
 * Converts Hozo's step increment (`step`) into Jetpack Compose Material 3's
 * discrete stop count (`steps`, excluding the two endpoints).
 *
 * Returns `0` (continuous) when the step does not divide the span cleanly or
 * exceeds a dense tick cap (where Material 3 renders overlapping tick dots).
 */
export function computeComposeSliderSteps(min: number, max: number, step: number): number {
  const span = max - min
  if (span <= 0 || step <= 0) return 0
  const intervals = span / step
  const rounded = Math.round(intervals)
  if (Math.abs(intervals - rounded) > 1e-6 || rounded <= 1) return 0
  const intermediate = rounded - 1
  return intermediate <= 100 ? intermediate : 0
}

/** Maps a Hozo fractional bottom-sheet detent (0..1) onto SwiftUI's `PresentationDetent`. */
export function toSwiftPresentationDetent(fraction: number): PresentationDetent {
  if (Math.abs(fraction - 0.5) < 0.02) return 'medium'
  if (fraction >= 0.98) return 'large'
  return { fraction }
}

/**
 * Reports whether `detents` includes intermediate stops that Material 3's
 * two-stop `ModalBottomSheet` (partial ~50% + full) cannot represent faithfully.
 */
export function hasCustomComposeDetents(detents: readonly number[]): boolean {
  return detents.some((d) => d > 0 && d < 0.9 && Math.abs(d - 0.5) > 0.15)
}
