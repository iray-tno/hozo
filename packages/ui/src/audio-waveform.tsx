/**
 * An audio waveform viewer, range selector, and marker editor for Web and React Native (#3203).
 *
 * Renders precomputed amplitude peaks as proportional bars over a shared time
 * axis, supports seeking via accessible timeline segments and step buttons,
 * highlights a selectable time range, and synchronizes timestamped markers with
 * an accessible list and live status announcements.
 */

import { cx, Pressable, Section, Text, View } from '@hozo/core'
import { Fragment, useMemo, useRef, useState } from 'react'
import {
  formatWaveformRange,
  formatWaveformTime,
  layoutAudioWaveform,
  nextMarkerNumber,
  normalizeTimeRange,
  sortWaveformMarkers,
  timeToPercent,
  type WaveformMarker,
  type WaveformMarkerTone,
  type WaveformTimeRange,
} from './audio-waveform-model.ts'
import { HozoButton } from './button.tsx'
import { HozoBadge } from './status.tsx'

export type {
  WaveformBar,
  WaveformLayout,
  WaveformLayoutOptions,
  WaveformMarker,
  WaveformMarkerTone,
  WaveformTick,
  WaveformTimeRange,
} from './audio-waveform-model.ts'
export {
  bucketWaveformPeaks,
  clampTimeMs,
  formatWaveformRange,
  formatWaveformTime,
  layoutAudioWaveform,
  nextMarkerNumber,
  normalizeTimeRange,
  sortWaveformMarkers,
  timeToPercent,
  waveformScaleTicks,
} from './audio-waveform-model.ts'

export interface HozoAudioWaveformProps {
  /** Precomputed amplitude peaks normalized to `0..1`. */
  peaks: readonly number[]
  /** Total recording duration in milliseconds. */
  durationMs: number
  /** Optional heading shown in the header. */
  title?: string
  /** Controlled playhead position in milliseconds. */
  currentTimeMs?: number
  /** Initial playhead position in milliseconds when uncontrolled. */
  defaultCurrentTimeMs?: number
  /** Called whenever the user seeks the playhead. */
  onSeek?: (timeMs: number) => void
  /** Controlled selected time range. */
  range?: WaveformTimeRange | null
  /** Initial selected time range when uncontrolled. */
  defaultRange?: WaveformTimeRange | null
  /** Called when the user sets or clears the selected time range. */
  onRangeChange?: (range: WaveformTimeRange | null) => void
  /** Controlled list of timestamped markers. */
  markers?: readonly WaveformMarker[]
  /** Initial markers when uncontrolled. */
  defaultMarkers?: readonly WaveformMarker[]
  /** Called when a marker is added or removed. */
  onMarkersChange?: (markers: WaveformMarker[]) => void
  /** Controlled selected marker id. */
  selectedMarkerId?: string | null
  /** Initial selected marker id when uncontrolled. */
  defaultSelectedMarkerId?: string | null
  /** Called when a marker is selected or cleared. */
  onSelectMarker?: (marker: WaveformMarker | null) => void
  /** Maximum number of visual peak bars rendered (`1..128`). Defaults to `40`. */
  maxBars?: number
  /** Fine step-seek interval in milliseconds (coarse step is `5x`). Defaults to `1000`. */
  seekStepMs?: number
  /** Hide range editing and marker add/remove controls when true. */
  readOnly?: boolean
  /** Accessible name for the waveform region. Defaults to `title` or `"Audio waveform"`. */
  accessibilityLabel?: string
  /** Message shown when `peaks` is empty or `durationMs <= 0`. */
  emptyMessage?: string
  /** Extra classes applied to the outer frame. */
  className?: string
}

const FRAME =
  'flex w-full flex-col overflow-hidden rounded-hozo-surface border border-hozo-border bg-hozo-surface text-sm text-hozo-text-body shadow-hozo-surface'
const HEADER =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const HEADER_LEFT = 'flex min-w-0 flex-row flex-wrap items-center gap-2'
const HEADER_TITLE = 'text-sm font-semibold text-hozo-text'
const CONTROLS = 'flex flex-row flex-wrap items-center gap-2'

const STAGE_WRAP = 'flex flex-col gap-2 px-3 py-3'
const WAVEFORM_CANVAS =
  'relative flex h-24 w-full flex-row items-center overflow-hidden rounded-hozo-inset border border-hozo-border bg-hozo-surface-raised px-2 py-2'
const BARS_ROW = 'flex h-full w-full flex-row items-center gap-1'
const BAR_SLOT = 'flex h-full flex-1 flex-col items-center justify-center'
const BAR_IDLE = 'w-full rounded-hozo-inset bg-hozo-border web:forced-colors:border'
const BAR_PLAYED = 'w-full rounded-hozo-inset bg-hozo-accent web:forced-colors:border'
const BAR_IN_RANGE = 'w-full rounded-hozo-inset bg-hozo-code-highlight web:forced-colors:border'

const RANGE_OVERLAY =
  'pointer-events-none absolute top-0 bottom-0 border-x border-hozo-accent bg-hozo-accent-subtle opacity-60 web:forced-colors:border'
const PLAYHEAD_LINE =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-danger web:forced-colors:border'
const MARKER_PIN_ACCENT =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-accent web:forced-colors:border'
const MARKER_PIN_WARN =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-code-highlight web:forced-colors:border'
const MARKER_PIN_DANGER =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-danger web:forced-colors:border'
const MARKER_PIN_NEUTRAL =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-text-muted web:forced-colors:border'

const SEEK_OVERLAY = 'absolute inset-0 flex flex-row items-stretch'
const SEEK_SEGMENT =
  'flex h-full min-h-8 flex-1 flex-row items-center justify-center cursor-pointer hover:bg-hozo-surface-hover/30 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-hozo-focus'

const RULER = 'flex w-full flex-row items-center'
const RULER_TICK = 'font-mono text-xs text-hozo-text-muted'

const TOOLBAR =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-t border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const STATUS_LINE = 'px-3 py-2 text-xs text-hozo-text-muted'

const MARKERS_SECTION = 'flex flex-col border-t border-hozo-border'
const MARKERS_HEADER =
  'flex flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border-subtle bg-hozo-surface-sunken px-3 py-2'
const MARKERS_TITLE = 'text-xs font-semibold text-hozo-text'
const MARKER_ROW =
  'flex min-h-10 flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border-subtle bg-hozo-surface px-3 py-2'
const MARKER_ROW_SELECTED =
  'flex min-h-10 flex-row flex-wrap items-center justify-between gap-2 border-b border-hozo-border-subtle bg-hozo-accent-subtle px-3 py-2'
const MARKER_SELECT_BTN =
  'flex min-h-8 min-w-0 flex-1 flex-row flex-wrap items-center gap-2 rounded-hozo-inset px-2 py-1 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const MARKER_TIME = 'shrink-0 font-mono text-xs font-semibold text-hozo-text'
const MARKER_LABEL = 'text-xs font-medium text-hozo-text'
const MARKER_NOTE = 'text-xs text-hozo-text-muted'
const EMPTY = 'px-4 py-6 text-center text-sm text-hozo-text-muted'

const SEEK_SEGMENTS = 10

function markerToneBadge(tone: WaveformMarkerTone = 'accent'): 'accent' | 'danger' | 'neutral' {
  if (tone === 'danger') return 'danger'
  if (tone === 'accent') return 'accent'
  return 'neutral'
}

function markerToneLabel(tone: WaveformMarkerTone = 'accent'): string {
  if (tone === 'danger') return 'issue'
  if (tone === 'warn') return 'warn'
  if (tone === 'neutral') return 'note'
  return 'cue'
}

export function HozoAudioWaveform({
  peaks,
  durationMs,
  title,
  currentTimeMs,
  defaultCurrentTimeMs = 0,
  onSeek,
  range,
  defaultRange = null,
  onRangeChange,
  markers,
  defaultMarkers = [],
  onMarkersChange,
  selectedMarkerId,
  defaultSelectedMarkerId = null,
  onSelectMarker,
  maxBars = 40,
  seekStepMs = 1000,
  readOnly = false,
  accessibilityLabel,
  emptyMessage = 'No waveform peaks to display.',
  className,
}: HozoAudioWaveformProps) {
  const [uncontrolledTimeMs, setUncontrolledTimeMs] = useState(defaultCurrentTimeMs)
  const [uncontrolledRange, setUncontrolledRange] = useState<WaveformTimeRange | null>(defaultRange)
  const [uncontrolledMarkers, setUncontrolledMarkers] = useState<WaveformMarker[]>([
    ...defaultMarkers,
  ])
  const [uncontrolledSelectedMarkerId, setUncontrolledSelectedMarkerId] = useState<string | null>(
    defaultSelectedMarkerId,
  )
  const [announcement, setAnnouncement] = useState('')
  const nextNumberRef = useRef(1)

  const activeTimeMs = currentTimeMs !== undefined ? currentTimeMs : uncontrolledTimeMs
  const activeRange = range !== undefined ? range : uncontrolledRange
  const activeMarkers = markers !== undefined ? markers : uncontrolledMarkers
  const activeSelectedMarkerId =
    selectedMarkerId !== undefined ? selectedMarkerId : uncontrolledSelectedMarkerId

  const layout = useMemo(
    () =>
      layoutAudioWaveform(peaks, durationMs, {
        maxBars,
        currentTimeMs: activeTimeMs,
        range: activeRange,
      }),
    [peaks, durationMs, maxBars, activeTimeMs, activeRange],
  )

  const sortedMarkers = useMemo(
    () => sortWaveformMarkers(activeMarkers, layout.durationMs),
    [activeMarkers, layout.durationMs],
  )

  const stepMs = Number.isFinite(seekStepMs) && seekStepMs > 0 ? Math.round(seekStepMs) : 1000
  const coarseStepMs = stepMs * 5

  function seekTo(nextTimeMs: number, message?: string) {
    const clamped = Math.min(layout.durationMs, Math.max(0, Math.round(nextTimeMs)))
    if (currentTimeMs === undefined) setUncontrolledTimeMs(clamped)
    onSeek?.(clamped)
    setAnnouncement(message ?? `Playhead at ${formatWaveformTime(clamped)}`)
  }

  function updateRange(next: WaveformTimeRange | null, message: string) {
    const normalized = normalizeTimeRange(next, layout.durationMs)
    if (range === undefined) setUncontrolledRange(normalized)
    onRangeChange?.(normalized)
    setAnnouncement(message)
  }

  function handleSetRangeStart() {
    if (layout.durationMs <= 0) return
    const start = layout.currentTimeMs
    const existingEnd = layout.range?.endMs
    const end =
      existingEnd !== undefined && existingEnd > start
        ? existingEnd
        : Math.min(layout.durationMs, start + coarseStepMs)
    if (end <= start) {
      const adjustedStart = Math.max(0, start - coarseStepMs)
      const next = { startMs: adjustedStart, endMs: start }
      updateRange(next, `Range set to ${formatWaveformRange(next)}`)
      return
    }
    const next = { startMs: start, endMs: end }
    updateRange(next, `Range set to ${formatWaveformRange(next)}`)
  }

  function handleSetRangeEnd() {
    if (layout.durationMs <= 0) return
    const end = layout.currentTimeMs
    const existingStart = layout.range?.startMs
    const start =
      existingStart !== undefined && existingStart < end
        ? existingStart
        : Math.max(0, end - coarseStepMs)
    if (end <= start) {
      const adjustedEnd = Math.min(layout.durationMs, end + coarseStepMs)
      const next = { startMs: end, endMs: adjustedEnd }
      updateRange(next, `Range set to ${formatWaveformRange(next)}`)
      return
    }
    const next = { startMs: start, endMs: end }
    updateRange(next, `Range set to ${formatWaveformRange(next)}`)
  }

  function handleAddMarker() {
    if (layout.durationMs <= 0) return
    const number = nextMarkerNumber(activeMarkers, nextNumberRef.current)
    nextNumberRef.current = number + 1
    const marker: WaveformMarker = {
      id: `marker-${number}`,
      timeMs: layout.currentTimeMs,
      label: `Marker ${number}`,
      tone: 'accent',
    }
    const nextList = [...activeMarkers, marker]
    if (markers === undefined) setUncontrolledMarkers(nextList)
    onMarkersChange?.(nextList)
    if (selectedMarkerId === undefined) setUncontrolledSelectedMarkerId(marker.id)
    onSelectMarker?.(marker)
    setAnnouncement(`Added ${marker.label} at ${formatWaveformTime(marker.timeMs)}`)
  }

  function handleRemoveMarker(target: WaveformMarker) {
    const nextList = activeMarkers.filter((item) => item.id !== target.id)
    if (markers === undefined) setUncontrolledMarkers(nextList)
    onMarkersChange?.(nextList)
    if (activeSelectedMarkerId === target.id) {
      if (selectedMarkerId === undefined) setUncontrolledSelectedMarkerId(null)
      onSelectMarker?.(null)
    }
    setAnnouncement(`Removed ${target.label}`)
  }

  function handleSelectMarker(target: WaveformMarker) {
    const nextSelected = activeSelectedMarkerId === target.id ? null : target
    if (selectedMarkerId === undefined) setUncontrolledSelectedMarkerId(nextSelected?.id ?? null)
    onSelectMarker?.(nextSelected)
    if (nextSelected) {
      seekTo(
        nextSelected.timeMs,
        `Selected ${nextSelected.label} at ${formatWaveformTime(nextSelected.timeMs)}`,
      )
    } else {
      setAnnouncement(`Cleared marker selection`)
    }
  }

  const label = accessibilityLabel ?? title ?? 'Audio waveform'
  const hasWaveform = layout.bars.length > 0 && layout.durationMs > 0
  const seekSegments = Array.from({ length: SEEK_SEGMENTS }, (_, index) => {
    const startMs = Math.round((layout.durationMs * index) / SEEK_SEGMENTS)
    const endMs = Math.round((layout.durationMs * (index + 1)) / SEEK_SEGMENTS)
    const targetMs = Math.round((startMs + endMs) / 2)
    return { index, startMs, endMs, targetMs }
  })
  const activeSegmentIndex = hasWaveform
    ? Math.min(
        SEEK_SEGMENTS - 1,
        Math.floor((layout.currentTimeMs / layout.durationMs) * SEEK_SEGMENTS),
      )
    : -1

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {`${formatWaveformTime(layout.currentTimeMs)} / ${formatWaveformTime(layout.durationMs)}`}
          </HozoBadge>
          {layout.range ? (
            <HozoBadge tone="accent">{`range ${formatWaveformRange(layout.range)}`}</HozoBadge>
          ) : null}
          <HozoBadge tone="neutral">{`${sortedMarkers.length} markers`}</HozoBadge>
        </View>
        {hasWaveform ? (
          <View className={CONTROLS}>
            <HozoButton
              size="sm"
              tone="neutral"
              accessibilityLabel={`Seek back ${coarseStepMs / 1000} seconds`}
              onPress={() => seekTo(layout.currentTimeMs - coarseStepMs)}
            >
              {`-${coarseStepMs / 1000}s`}
            </HozoButton>
            <HozoButton
              size="sm"
              tone="neutral"
              accessibilityLabel={`Seek back ${stepMs / 1000} second`}
              onPress={() => seekTo(layout.currentTimeMs - stepMs)}
            >
              {`-${stepMs / 1000}s`}
            </HozoButton>
            <HozoButton
              size="sm"
              tone="neutral"
              accessibilityLabel={`Seek forward ${stepMs / 1000} second`}
              onPress={() => seekTo(layout.currentTimeMs + stepMs)}
            >
              {`+${stepMs / 1000}s`}
            </HozoButton>
            <HozoButton
              size="sm"
              tone="neutral"
              accessibilityLabel={`Seek forward ${coarseStepMs / 1000} seconds`}
              onPress={() => seekTo(layout.currentTimeMs + coarseStepMs)}
            >
              {`+${coarseStepMs / 1000}s`}
            </HozoButton>
          </View>
        ) : null}
      </View>

      {!hasWaveform ? (
        <Text className={EMPTY}>{emptyMessage}</Text>
      ) : (
        <View className={STAGE_WRAP}>
          <View className={WAVEFORM_CANVAS}>
            {layout.rangeStartPct !== null && layout.rangeWidthPct !== null ? (
              <View
                className={RANGE_OVERLAY}
                style={{
                  insetInlineStart: `${layout.rangeStartPct}%`,
                  width: `${layout.rangeWidthPct}%`,
                }}
              />
            ) : null}

            <View className={BARS_ROW}>
              {layout.bars.map((bar) => (
                <View key={bar.index} className={BAR_SLOT}>
                  {bar.inRange ? (
                    <View className={BAR_IN_RANGE} style={{ height: `${bar.heightPct}%` }} />
                  ) : bar.played ? (
                    <View className={BAR_PLAYED} style={{ height: `${bar.heightPct}%` }} />
                  ) : (
                    <View className={BAR_IDLE} style={{ height: `${bar.heightPct}%` }} />
                  )}
                </View>
              ))}
            </View>

            {sortedMarkers.map((marker) => {
              const pinStyle = {
                insetInlineStart: `${timeToPercent(marker.timeMs, layout.durationMs)}%`,
              } as const
              if (marker.tone === 'danger') {
                return <View key={marker.id} className={MARKER_PIN_DANGER} style={pinStyle} />
              }
              if (marker.tone === 'warn') {
                return <View key={marker.id} className={MARKER_PIN_WARN} style={pinStyle} />
              }
              if (marker.tone === 'neutral') {
                return <View key={marker.id} className={MARKER_PIN_NEUTRAL} style={pinStyle} />
              }
              return <View key={marker.id} className={MARKER_PIN_ACCENT} style={pinStyle} />
            })}

            <View
              className={PLAYHEAD_LINE}
              style={{ insetInlineStart: `${layout.playheadPct}%` }}
            />

            <View className={SEEK_OVERLAY}>
              {seekSegments.map((segment) => {
                const isActive = segment.index === activeSegmentIndex
                const segmentLabel = `Seek to ${formatWaveformTime(segment.targetMs)} (segment ${formatWaveformTime(segment.startMs)} to ${formatWaveformTime(segment.endMs)})`
                return (
                  <Pressable
                    key={segment.index}
                    accessibilityRole="button"
                    accessibilityLabel={segmentLabel}
                    aria-pressed={isActive}
                    onPress={() => seekTo(segment.targetMs)}
                    className={SEEK_SEGMENT}
                  />
                )
              })}
            </View>
          </View>

          <View className={RULER}>
            {layout.ticks.map((tick, index) => (
              <Fragment key={tick.timeMs}>
                {index > 0 ? (
                  <View
                    style={{ flexGrow: tick.timeMs - (layout.ticks[index - 1]?.timeMs ?? 0) }}
                  />
                ) : null}
                <Text className={RULER_TICK}>{formatWaveformTime(tick.timeMs)}</Text>
              </Fragment>
            ))}
          </View>
        </View>
      )}

      {hasWaveform && !readOnly ? (
        <View className={TOOLBAR}>
          <View className={CONTROLS}>
            <HozoButton size="sm" tone="neutral" onPress={handleSetRangeStart}>
              Set start
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={handleSetRangeEnd}>
              Set end
            </HozoButton>
            {layout.range ? (
              <HozoButton
                size="sm"
                tone="neutral"
                onPress={() => updateRange(null, 'Cleared time range')}
              >
                Clear range
              </HozoButton>
            ) : null}
          </View>
          <View className={CONTROLS}>
            <HozoButton size="sm" tone="accent" onPress={handleAddMarker}>
              Add marker
            </HozoButton>
          </View>
        </View>
      ) : null}

      {announcement ? (
        <Text accessibilityLiveRegion="polite" className={STATUS_LINE}>
          {announcement}
        </Text>
      ) : null}

      {hasWaveform ? (
        <View className={MARKERS_SECTION}>
          <View className={MARKERS_HEADER}>
            <Text className={MARKERS_TITLE}>Markers</Text>
          </View>
          {sortedMarkers.length === 0 ? (
            <Text className={EMPTY}>No markers placed yet.</Text>
          ) : (
            sortedMarkers.map((marker) => {
              const isSelected = marker.id === activeSelectedMarkerId
              const timeText = formatWaveformTime(marker.timeMs)
              const buttonLabel = `${marker.label} at ${timeText} (${markerToneLabel(marker.tone)})${marker.note ? `: ${marker.note}` : ''}`
              return (
                <View key={marker.id} className={isSelected ? MARKER_ROW_SELECTED : MARKER_ROW}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={buttonLabel}
                    aria-pressed={isSelected}
                    onPress={() => handleSelectMarker(marker)}
                    className={MARKER_SELECT_BTN}
                  >
                    <Text className={MARKER_TIME}>{timeText}</Text>
                    <HozoBadge tone={markerToneBadge(marker.tone)}>
                      {markerToneLabel(marker.tone)}
                    </HozoBadge>
                    <Text className={MARKER_LABEL}>{marker.label}</Text>
                    {marker.note ? <Text className={MARKER_NOTE}>{marker.note}</Text> : null}
                  </Pressable>
                  {!readOnly ? (
                    <HozoButton
                      size="sm"
                      tone="neutral"
                      accessibilityLabel={`Remove ${marker.label}`}
                      onPress={() => handleRemoveMarker(marker)}
                    >
                      Remove
                    </HozoButton>
                  ) : null}
                </View>
              )
            })
          )}
        </View>
      ) : null}
    </Section>
  )
}

export type { HozoAudioWaveformProps as AudioWaveformProps }
export { HozoAudioWaveform as AudioWaveform }
