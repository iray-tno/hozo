/**
 * Pure peak-bucketing, timeline, range, and marker model for `AudioWaveform` (#3203).
 *
 * Works entirely from precomputed amplitude peaks (`0..1`) and millisecond
 * durations so apps avoid bundling an audio decoder just to display, seek,
 * select ranges, or annotate recordings on Web and React Native.
 */

export type WaveformMarkerTone = 'accent' | 'neutral' | 'warn' | 'danger'

export interface WaveformMarker {
  id: string
  /** Position along the track in milliseconds (`0..durationMs`). */
  timeMs: number
  label: string
  note?: string
  tone?: WaveformMarkerTone
}

export interface WaveformTimeRange {
  startMs: number
  endMs: number
}

export interface WaveformBar {
  index: number
  /** Peak amplitude normalized to `0..1`. */
  amplitude: number
  startMs: number
  endMs: number
  midpointMs: number
  /** Visual height percentage clamped to `12..100` so silence remains visible. */
  heightPct: number
  played: boolean
  inRange: boolean
}

export interface WaveformTick {
  timeMs: number
  pct: number
}

export interface WaveformLayoutOptions {
  /** Maximum number of visual peak bars. Clamped to `1..128`, default `40`. */
  maxBars?: number
  /** Current playhead position in milliseconds. */
  currentTimeMs?: number
  /** Optional selected time range. */
  range?: WaveformTimeRange | null
}

export interface WaveformLayout {
  durationMs: number
  currentTimeMs: number
  playheadPct: number
  range: WaveformTimeRange | null
  rangeStartPct: number | null
  rangeWidthPct: number | null
  bars: WaveformBar[]
  ticks: WaveformTick[]
}

const DEFAULT_MAX_BARS = 40
const MAX_BARS_CAP = 128
const MIN_BAR_HEIGHT_PCT = 12

export function clampTimeMs(timeMs: number, durationMs: number): number {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0
  if (!Number.isFinite(timeMs) || safeDuration === 0) return 0
  return Math.min(safeDuration, Math.max(0, Math.round(timeMs)))
}

export function timeToPercent(timeMs: number, durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 0
  const clamped = clampTimeMs(timeMs, durationMs)
  return Number(((clamped / durationMs) * 100).toFixed(2))
}

export function normalizeTimeRange(
  range: WaveformTimeRange | null | undefined,
  durationMs: number,
): WaveformTimeRange | null {
  if (!range || !Number.isFinite(durationMs) || durationMs <= 0) return null
  const a = clampTimeMs(range.startMs, durationMs)
  const b = clampTimeMs(range.endMs, durationMs)
  const startMs = Math.min(a, b)
  const endMs = Math.max(a, b)
  return endMs > startMs ? { startMs, endMs } : null
}

/**
 * Carry-safe `m:ss.t` formatter. Rounds to the nearest tenth of a second
 * before splitting minutes and seconds so `59_960 ms` formats as `1:00.0`,
 * never `0:60.0`.
 */
export function formatWaveformTime(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0
  const totalTenths = Math.round(safe / 100)
  const totalSeconds = Math.floor(totalTenths / 10)
  const tenths = totalTenths % 10
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`
}

export function formatWaveformRange(range: WaveformTimeRange): string {
  return `${formatWaveformTime(range.startMs)}–${formatWaveformTime(range.endMs)}`
}

/**
 * Downsample and clamp raw amplitude peaks to `0..1` using a max-envelope per
 * bucket. Iterative so arbitrarily large peak arrays never overflow the stack.
 */
export function bucketWaveformPeaks(
  peaks: readonly number[],
  maxBars: number = DEFAULT_MAX_BARS,
): number[] {
  if (peaks.length === 0) return []
  const cap = Number.isFinite(maxBars)
    ? Math.min(MAX_BARS_CAP, Math.max(1, Math.floor(maxBars)))
    : DEFAULT_MAX_BARS

  const sanitize = (value: number): number =>
    Number.isFinite(value) ? Math.min(1, Math.max(0, Math.abs(value))) : 0

  if (peaks.length <= cap) {
    return peaks.map((peak) => Number(sanitize(peak).toFixed(3)))
  }

  const out: number[] = []
  const step = peaks.length / cap
  for (let i = 0; i < cap; i += 1) {
    const start = Math.floor(i * step)
    const end = Math.max(start + 1, Math.floor((i + 1) * step))
    let peak = 0
    for (let j = start; j < end && j < peaks.length; j += 1) {
      const value = sanitize(peaks[j] ?? 0)
      if (value > peak) peak = value
    }
    out.push(Number(peak.toFixed(3)))
  }
  return out
}

export function waveformScaleTicks(durationMs: number, intervals = 4): WaveformTick[] {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? Math.round(durationMs) : 0
  if (safeDuration === 0) return [{ timeMs: 0, pct: 0 }]
  const count = Math.max(1, Math.floor(intervals))
  const ticks: WaveformTick[] = []
  for (let i = 0; i <= count; i += 1) {
    const timeMs = Math.round((safeDuration * i) / count)
    ticks.push({ timeMs, pct: Number(((i / count) * 100).toFixed(2)) })
  }
  return ticks
}

export function layoutAudioWaveform(
  peaks: readonly number[],
  durationMs: number,
  options: WaveformLayoutOptions = {},
): WaveformLayout {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? Math.round(durationMs) : 0
  const currentTimeMs = clampTimeMs(options.currentTimeMs ?? 0, safeDuration)
  const playheadPct = timeToPercent(currentTimeMs, safeDuration)
  const range = normalizeTimeRange(options.range, safeDuration)
  const rangeStartPct = range ? timeToPercent(range.startMs, safeDuration) : null
  const rangeWidthPct =
    range && rangeStartPct !== null
      ? Number(Math.max(1, timeToPercent(range.endMs, safeDuration) - rangeStartPct).toFixed(2))
      : null

  const bucketed = bucketWaveformPeaks(peaks, options.maxBars)
  const count = bucketed.length
  const bars: WaveformBar[] = bucketed.map((amplitude, index) => {
    const startMs = count > 0 ? Math.round((safeDuration * index) / count) : 0
    const endMs = count > 0 ? Math.round((safeDuration * (index + 1)) / count) : 0
    const midpointMs = Math.round((startMs + endMs) / 2)
    const heightPct = Math.round(MIN_BAR_HEIGHT_PCT + amplitude * (100 - MIN_BAR_HEIGHT_PCT))
    const played = safeDuration > 0 && midpointMs <= currentTimeMs
    const inRange = range !== null && endMs > range.startMs && startMs < range.endMs
    return {
      index,
      amplitude,
      startMs,
      endMs,
      midpointMs,
      heightPct,
      played,
      inRange,
    }
  })

  return {
    durationMs: safeDuration,
    currentTimeMs,
    playheadPct,
    range,
    rangeStartPct,
    rangeWidthPct,
    bars,
    ticks: waveformScaleTicks(safeDuration, 4),
  }
}

export function sortWaveformMarkers(
  markers: readonly WaveformMarker[],
  durationMs: number,
): WaveformMarker[] {
  return markers
    .map((marker) => ({
      ...marker,
      timeMs: clampTimeMs(marker.timeMs, durationMs),
    }))
    .sort((a, b) => a.timeMs - b.timeMs || a.id.localeCompare(b.id))
}

/**
 * The number after every one in use. It is read from the id `AudioWaveform`
 * gives a marker as well as from its label: the label is translated, and may
 * have been changed since.
 */
export function nextMarkerNumber(markers: readonly WaveformMarker[], floor = 1): number {
  let max = Math.max(0, floor - 1)
  for (const marker of markers) {
    for (const match of [
      /^marker-(\d+)$/.exec(marker.id),
      /^Marker (\d+)$/.exec(marker.label.trim()),
    ]) {
      const value = Number.parseInt(match?.[1] ?? '0', 10)
      if (value > max) max = value
    }
  }
  return max + 1
}
