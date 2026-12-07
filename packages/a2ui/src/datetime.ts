/**
 * Pure civil ISO-8601 date and time helpers for A2UI `DateTimeInput`.
 *
 * Avoids `Date` construction so dates and times never shift across local
 * timezones or DST boundaries, matching `@hozo/form`'s civil record types.
 */

export interface A2uiCalendarDate {
  readonly year: number
  /** 1–12 */
  readonly month: number
  /** 1–31 */
  readonly day: number
}

export interface A2uiCalendarTime {
  /** 0–23 */
  readonly hour: number
  /** 0–59 */
  readonly minute: number
  /** 0–59 */
  readonly second?: number
}

export type A2uiCalendarDateTime = A2uiCalendarDate & A2uiCalendarTime

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/
const ISO_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31
}

function pad2(value: number): string {
  return String(Math.trunc(value)).padStart(2, '0')
}

function pad4(value: number): string {
  return String(Math.trunc(value)).padStart(4, '0')
}

function buildDate(year: number, month: number, day: number): A2uiCalendarDate | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  if (month < 1 || month > 12) return null
  if (day < 1 || day > daysInMonth(year, month)) return null
  return { year, month, day }
}

function buildTime(hour: number, minute: number, second?: number): A2uiCalendarTime | null {
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  if (second !== undefined) {
    if (!Number.isInteger(second) || second < 0 || second > 59) return null
    return { hour, minute, second }
  }
  return { hour, minute }
}

/** Parses a civil ISO date (`YYYY-MM-DD`) into `{ year, month, day }`, or `null` if invalid. */
export function parseIsoDate(value: unknown): A2uiCalendarDate | null {
  if (typeof value !== 'string') return null
  const match = ISO_DATE_RE.exec(value.trim())
  if (!match) return null
  return buildDate(Number(match[1]), Number(match[2]), Number(match[3]))
}

/** Formats `{ year, month, day }` as `YYYY-MM-DD`. */
export function formatIsoDate(date: A2uiCalendarDate): string {
  return `${pad4(date.year)}-${pad2(date.month)}-${pad2(date.day)}`
}

/** Parses a civil ISO time (`HH:mm` or `HH:mm:ss`) into `{ hour, minute, second? }`, or `null`. */
export function parseIsoTime(value: unknown): A2uiCalendarTime | null {
  if (typeof value !== 'string') return null
  const match = ISO_TIME_RE.exec(value.trim())
  if (!match) return null
  return buildTime(
    Number(match[1]),
    Number(match[2]),
    match[3] === undefined ? undefined : Number(match[3]),
  )
}

/** Formats `{ hour, minute }` as `HH:mm` (omitting seconds when absent or zero). */
export function formatIsoTime(time: A2uiCalendarTime): string {
  const base = `${pad2(time.hour)}:${pad2(time.minute)}`
  return time.second ? `${base}:${pad2(time.second)}` : base
}

/** Parses a civil ISO date-time (`YYYY-MM-DDTHH:mm` or `YYYY-MM-DD HH:mm`), or `null`. */
export function parseIsoDateTime(value: unknown): A2uiCalendarDateTime | null {
  if (typeof value !== 'string') return null
  const match = ISO_DATETIME_RE.exec(value.trim())
  if (!match) return null
  const date = buildDate(Number(match[1]), Number(match[2]), Number(match[3]))
  const time = buildTime(
    Number(match[4]),
    Number(match[5]),
    match[6] === undefined ? undefined : Number(match[6]),
  )
  if (!date || !time) return null
  return { ...date, ...time }
}

/** Formats `{ year, month, day, hour, minute }` as `YYYY-MM-DDTHH:mm`. */
export function formatIsoDateTime(value: A2uiCalendarDateTime): string {
  return `${formatIsoDate(value)}T${formatIsoTime(value)}`
}
