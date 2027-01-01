/**
 * An audio waveform viewer, range selector, and marker editor for Web and React Native (#3203).
 *
 * Renders precomputed amplitude peaks as proportional bars over a shared time
 * axis, supports seeking with a slider over the waveform and step buttons,
 * highlights a selectable time range, and synchronizes timestamped markers with
 * an accessible list and live status announcements.
 *
 * A drag moves the playhead here and calls `onSeek` once, when it ends: a
 * player that seeks on every frame of a drag stutters.
 */

import {
  cx,
  hozoAudioWaveformMessages,
  Pressable,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import { Slider } from '@hozo/patterns'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import {
  clampTimeMs,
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
  /** Called when the user seeks the playhead: once for a drag, when it ends. */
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
  /** What an arrow key and the fine buttons move by, in milliseconds (coarse step is `5x`). Defaults to `1000`. */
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
const HEADER_LEFT = 'flex min-w-0 max-w-full flex-row flex-wrap items-center gap-2'
const HEADER_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const CONTROLS = 'flex max-w-full flex-row flex-wrap items-center gap-2'

const STAGE_WRAP = 'flex flex-col gap-2 px-3 py-3'
const WAVEFORM_CANVAS =
  'flex h-24 w-full flex-row items-stretch overflow-hidden rounded-hozo-inset border border-hozo-border bg-hozo-surface-raised px-2 py-2'
/** What every position is a percentage of, so that bars, pins and playhead agree. */
const PLOT = 'relative flex flex-1 flex-row items-center'
const BARS_ROW = 'flex h-full w-full flex-row items-center gap-1'
const BAR_SLOT = 'flex h-full flex-1 flex-col items-center justify-center'
const BAR_IDLE = 'w-full rounded-hozo-inset bg-hozo-border web:forced-colors:border'
const BAR_PLAYED = 'w-full rounded-hozo-inset bg-hozo-accent web:forced-colors:border'
const BAR_IN_RANGE = 'w-full rounded-hozo-inset bg-hozo-code-highlight web:forced-colors:border'

const RANGE_OVERLAY =
  'pointer-events-none absolute top-0 bottom-0 border-x border-hozo-accent bg-hozo-accent-subtle opacity-60 web:forced-colors:border'
/** Not a colour of a marker: a red line would be read as one of `danger`. */
const PLAYHEAD_LINE =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-text web:forced-colors:border'
const MARKER_PIN_ACCENT =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-accent web:forced-colors:border'
const MARKER_PIN_WARN =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-code-highlight web:forced-colors:border'
const MARKER_PIN_DANGER =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-danger web:forced-colors:border'
const MARKER_PIN_NEUTRAL =
  'pointer-events-none absolute top-0 bottom-0 w-1 bg-hozo-text-muted web:forced-colors:border'

/**
 * The slider lies over the whole waveform, so that a press anywhere moves the
 * playhead. Its thumb is the part a keyboard and a screen reader find: a band
 * around the playhead line, which is drawn on its own. `touch-pan-y` leaves an
 * upward swipe to the page, where `touch-none` would stop it.
 */
const SCRUBBER = 'absolute inset-0 cursor-pointer select-none web:touch-pan-y'
const SCRUBBER_THUMB =
  'absolute inset-y-0 -ms-3 w-6 rounded-hozo-inset focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-hozo-focus'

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

/** The finest a drag can set: what `formatWaveformTime` shows. */
const DRAG_STEP_MS = 100
type Focusable = { focus?: () => void }

function markerToneBadge(tone: WaveformMarkerTone = 'accent'): 'accent' | 'danger' | 'neutral' {
  if (tone === 'danger') return 'danger'
  if (tone === 'accent') return 'accent'
  return 'neutral'
}

const TONE_KEYS = {
  accent: 'hozo.audioWaveform.toneAccent',
  neutral: 'hozo.audioWaveform.toneNeutral',
  warn: 'hozo.audioWaveform.toneWarn',
  danger: 'hozo.audioWaveform.toneDanger',
} as const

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
  emptyMessage,
  className,
}: HozoAudioWaveformProps) {
  const say = useHozoMessage(hozoAudioWaveformMessages)
  const [uncontrolledTimeMs, setUncontrolledTimeMs] = useState(defaultCurrentTimeMs)
  const [uncontrolledRange, setUncontrolledRange] = useState<WaveformTimeRange | null>(defaultRange)
  const [uncontrolledMarkers, setUncontrolledMarkers] = useState<WaveformMarker[]>([
    ...defaultMarkers,
  ])
  const [uncontrolledSelectedMarkerId, setUncontrolledSelectedMarkerId] = useState<string | null>(
    defaultSelectedMarkerId,
  )
  /** Where a drag has got to, until it is let go. */
  const [scrubMs, setScrubMs] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const nextNumberRef = useRef(1)
  // Removing a marker or clearing a range unmounts the pressed button; move
  // keyboard focus to the neighbour or the matching toolbar action instead.
  const markerButtons = useRef<Map<string, Focusable>>(new Map())
  const addMarkerButton = useRef<Focusable | null>(null)
  const setStartButton = useRef<Focusable | null>(null)
  const pendingFocus = useRef<
    { kind: 'marker'; id: string } | { kind: 'add' } | { kind: 'rangeStart' } | null
  >(null)

  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    if (target.kind === 'marker') {
      const button = markerButtons.current.get(target.id)
      if (button) {
        button.focus?.()
        return
      }
      addMarkerButton.current?.focus?.()
      return
    }
    if (target.kind === 'rangeStart') {
      setStartButton.current?.focus?.()
      return
    }
    addMarkerButton.current?.focus?.()
  })

  const activeTimeMs = currentTimeMs !== undefined ? currentTimeMs : uncontrolledTimeMs
  const activeRange = range !== undefined ? range : uncontrolledRange
  const activeMarkers = markers !== undefined ? markers : uncontrolledMarkers
  const activeSelectedMarkerId =
    selectedMarkerId !== undefined ? selectedMarkerId : uncontrolledSelectedMarkerId

  const layout = useMemo(
    () =>
      layoutAudioWaveform(peaks, durationMs, {
        maxBars,
        currentTimeMs: scrubMs ?? activeTimeMs,
        range: activeRange,
      }),
    [peaks, durationMs, maxBars, scrubMs, activeTimeMs, activeRange],
  )

  const sortedMarkers = useMemo(
    () => sortWaveformMarkers(activeMarkers, layout.durationMs),
    [activeMarkers, layout.durationMs],
  )

  const stepMs = Number.isFinite(seekStepMs) && seekStepMs > 0 ? Math.round(seekStepMs) : 1000
  const coarseStepMs = stepMs * 5

  /** `null` says nothing: a slider is read out by the reader itself. */
  function seekTo(nextTimeMs: number, message?: string | null) {
    const clamped = Math.min(layout.durationMs, Math.max(0, Math.round(nextTimeMs)))
    if (currentTimeMs === undefined) setUncontrolledTimeMs(clamped)
    onSeek?.(clamped)
    setAnnouncement(
      message === undefined
        ? say('hozo.audioWaveform.movedTo', { time: formatWaveformTime(clamped) })
        : (message ?? ''),
    )
  }

  function updateRange(next: WaveformTimeRange | null) {
    const normalized = normalizeTimeRange(next, layout.durationMs)
    if (range === undefined) setUncontrolledRange(normalized)
    onRangeChange?.(normalized)
    setAnnouncement(
      normalized
        ? say('hozo.audioWaveform.rangeSet', { range: formatWaveformRange(normalized) })
        : say('hozo.audioWaveform.rangeCleared'),
    )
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
      updateRange(next)
      return
    }
    const next = { startMs: start, endMs: end }
    updateRange(next)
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
      updateRange(next)
      return
    }
    const next = { startMs: start, endMs: end }
    updateRange(next)
  }

  function handleAddMarker() {
    if (layout.durationMs <= 0) return
    const number = nextMarkerNumber(activeMarkers, nextNumberRef.current)
    nextNumberRef.current = number + 1
    const marker: WaveformMarker = {
      id: `marker-${number}`,
      timeMs: layout.currentTimeMs,
      label: say('hozo.audioWaveform.markerName', { number }),
      tone: 'accent',
    }
    const nextList = [...activeMarkers, marker]
    if (markers === undefined) setUncontrolledMarkers(nextList)
    onMarkersChange?.(nextList)
    if (selectedMarkerId === undefined) setUncontrolledSelectedMarkerId(marker.id)
    onSelectMarker?.(marker)
    setAnnouncement(
      say('hozo.audioWaveform.markerAdded', {
        label: marker.label,
        time: formatWaveformTime(marker.timeMs),
      }),
    )
  }

  function handleRemoveMarker(target: WaveformMarker) {
    const removedIndex = sortedMarkers.findIndex((item) => item.id === target.id)
    const remaining = sortedMarkers.filter((item) => item.id !== target.id)
    const fallback = remaining[Math.min(Math.max(0, removedIndex), remaining.length - 1)]
    pendingFocus.current = fallback ? { kind: 'marker', id: fallback.id } : { kind: 'add' }

    const nextList = activeMarkers.filter((item) => item.id !== target.id)
    if (markers === undefined) setUncontrolledMarkers(nextList)
    onMarkersChange?.(nextList)
    if (activeSelectedMarkerId === target.id) {
      if (selectedMarkerId === undefined) setUncontrolledSelectedMarkerId(null)
      onSelectMarker?.(null)
    }
    setAnnouncement(say('hozo.audioWaveform.markerRemoved', { label: target.label }))
  }

  function handleSelectMarker(target: WaveformMarker) {
    const nextSelected = activeSelectedMarkerId === target.id ? null : target
    if (selectedMarkerId === undefined) setUncontrolledSelectedMarkerId(nextSelected?.id ?? null)
    onSelectMarker?.(nextSelected)
    if (nextSelected) {
      seekTo(
        nextSelected.timeMs,
        say('hozo.audioWaveform.markerSelected', {
          label: nextSelected.label,
          time: formatWaveformTime(nextSelected.timeMs),
        }),
      )
    } else {
      setAnnouncement(say('hozo.audioWaveform.selectionCleared'))
    }
  }

  const label = accessibilityLabel ?? title ?? say('hozo.audioWaveform.label')
  const hasWaveform = layout.bars.length > 0 && layout.durationMs > 0
  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {`${formatWaveformTime(layout.currentTimeMs)} / ${formatWaveformTime(layout.durationMs)}`}
          </HozoBadge>
          {layout.range ? (
            <HozoBadge tone="accent">
              {say('hozo.audioWaveform.range', { range: formatWaveformRange(layout.range) })}
            </HozoBadge>
          ) : null}
          <HozoBadge tone="neutral">
            {say(
              sortedMarkers.length === 1
                ? 'hozo.audioWaveform.oneMarker'
                : 'hozo.audioWaveform.markers',
              { count: sortedMarkers.length },
            )}
          </HozoBadge>
        </View>
        {hasWaveform ? (
          <View className={CONTROLS}>
            {[-coarseStepMs, -stepMs, stepMs, coarseStepMs].map((by) => {
              const seconds = Math.abs(by) / 1000
              return (
                <HozoButton
                  key={by}
                  size="sm"
                  tone="neutral"
                  accessibilityLabel={say(
                    by < 0 ? 'hozo.audioWaveform.back' : 'hozo.audioWaveform.forward',
                    { seconds },
                  )}
                  onPress={() => seekTo(layout.currentTimeMs + by)}
                >
                  {`${by < 0 ? '−' : '+'}${say('hozo.audioWaveform.seconds', { seconds })}`}
                </HozoButton>
              )
            })}
          </View>
        ) : null}
      </View>

      {!hasWaveform ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.audioWaveform.empty')}</Text>
      ) : (
        <View className={STAGE_WRAP}>
          <View className={WAVEFORM_CANVAS}>
            <View className={PLOT}>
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

              <Slider
                accessibilityLabel={say('hozo.audioWaveform.position')}
                valueText={(value) =>
                  say('hozo.audioWaveform.positionValue', {
                    time: formatWaveformTime(value),
                    duration: formatWaveformTime(layout.durationMs),
                  })
                }
                min={0}
                max={layout.durationMs}
                step={Math.min(DRAG_STEP_MS, stepMs)}
                keyStep={stepMs}
                bigStep={coarseStepMs}
                value={layout.currentTimeMs}
                onValueChange={setScrubMs}
                onValueCommit={(value) => {
                  setScrubMs(null)
                  if (value !== clampTimeMs(activeTimeMs, layout.durationMs)) seekTo(value, null)
                }}
                onValueCancel={() => setScrubMs(null)}
                className={SCRUBBER}
                thumbClassName={SCRUBBER_THUMB}
              />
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
            <HozoButton
              ref={(node) => {
                setStartButton.current = node
              }}
              size="sm"
              tone="neutral"
              onPress={handleSetRangeStart}
            >
              {say('hozo.audioWaveform.setStart')}
            </HozoButton>
            <HozoButton size="sm" tone="neutral" onPress={handleSetRangeEnd}>
              {say('hozo.audioWaveform.setEnd')}
            </HozoButton>
            {layout.range ? (
              <HozoButton
                size="sm"
                tone="neutral"
                onPress={() => {
                  pendingFocus.current = { kind: 'rangeStart' }
                  updateRange(null)
                }}
              >
                {say('hozo.audioWaveform.clearRange')}
              </HozoButton>
            ) : null}
          </View>
          <View className={CONTROLS}>
            <HozoButton
              ref={(node) => {
                addMarkerButton.current = node
              }}
              size="sm"
              tone="accent"
              onPress={handleAddMarker}
            >
              {say('hozo.audioWaveform.addMarker')}
            </HozoButton>
          </View>
        </View>
      ) : null}

      {/* Always here: a reader watches it for changes, and one that arrives with
          its first message in it may not be read. */}
      <View role="status" aria-live="polite">
        {announcement ? <Text className={STATUS_LINE}>{announcement}</Text> : null}
      </View>

      {hasWaveform ? (
        <View className={MARKERS_SECTION}>
          <View className={MARKERS_HEADER}>
            <Text className={MARKERS_TITLE}>{say('hozo.audioWaveform.listHeading')}</Text>
          </View>
          {sortedMarkers.length === 0 ? (
            <Text className={EMPTY}>{say('hozo.audioWaveform.noMarkers')}</Text>
          ) : (
            sortedMarkers.map((marker) => {
              const isSelected = marker.id === activeSelectedMarkerId
              const timeText = formatWaveformTime(marker.timeMs)
              const tone = say(TONE_KEYS[marker.tone ?? 'accent'])
              const buttonLabel = marker.note
                ? say('hozo.audioWaveform.markerWithNote', {
                    label: marker.label,
                    time: timeText,
                    tone,
                    note: marker.note,
                  })
                : say('hozo.audioWaveform.marker', { label: marker.label, time: timeText, tone })
              return (
                <View key={marker.id} className={isSelected ? MARKER_ROW_SELECTED : MARKER_ROW}>
                  <Pressable
                    ref={(node) => {
                      if (node) markerButtons.current.set(marker.id, node)
                      else markerButtons.current.delete(marker.id)
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={buttonLabel}
                    aria-pressed={isSelected}
                    onPress={() => handleSelectMarker(marker)}
                    className={MARKER_SELECT_BTN}
                  >
                    <Text className={MARKER_TIME}>{timeText}</Text>
                    <HozoBadge tone={markerToneBadge(marker.tone)}>{tone}</HozoBadge>
                    <Text className={MARKER_LABEL}>{marker.label}</Text>
                    {marker.note ? <Text className={MARKER_NOTE}>{marker.note}</Text> : null}
                  </Pressable>
                  {!readOnly ? (
                    <HozoButton
                      size="sm"
                      tone="neutral"
                      accessibilityLabel={say('hozo.audioWaveform.removeMarker', {
                        label: marker.label,
                      })}
                      onPress={() => handleRemoveMarker(marker)}
                    >
                      {say('hozo.audioWaveform.remove')}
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
