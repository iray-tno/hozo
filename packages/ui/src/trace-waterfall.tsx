/**
 * A trace / waterfall timeline viewer for Web and React Native (#3176).
 *
 * Displays nested execution spans (CI jobs, request traces, build phases) as
 * proportional bars synchronized with an accessible hierarchical list,
 * collapsible parent groups, error filtering, and a selected-span inspector.
 */

import {
  cx,
  hozoTraceWaterfallMessages,
  Pressable,
  ScrollView,
  Section,
  Text,
  useHozoMessage,
  View,
} from '@hozo/core'
import { useEffect, useMemo, useRef, useState } from 'react'
import { HozoButton } from './button.tsx'
import { HozoBadge } from './status.tsx'
import {
  formatTraceDuration,
  layoutTraceWaterfall,
  type TraceSpan,
  type TraceSpanStatus,
  type TraceWaterfallRow,
  traceScaleTicks,
} from './trace-waterfall-model.ts'

export type {
  TraceSpan,
  TraceSpanStatus,
  TraceWaterfallLayout,
  TraceWaterfallLayoutOptions,
  TraceWaterfallRow,
} from './trace-waterfall-model.ts'
export {
  formatTraceDuration,
  layoutTraceWaterfall,
  traceScaleTicks,
} from './trace-waterfall-model.ts'

export interface HozoTraceWaterfallProps {
  /** Flat list of timing spans; parent-child nesting is derived from `parentId`. */
  spans: readonly TraceSpan[]
  /** Optional heading shown in the waterfall header. */
  title?: string
  /** Controlled selected span id. */
  selectedId?: string | null
  /** Initial selected span id when uncontrolled. */
  defaultSelectedId?: string | null
  /** Called when the user selects or clears a span. */
  onSelectSpan?: (span: TraceSpan | null) => void
  /** Accessible name for the timeline region. Defaults to `title` or `"Trace waterfall"`. */
  accessibilityLabel?: string
  /** Message shown when `spans` is empty. */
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
const RULER =
  'flex flex-row items-center gap-2 border-b border-hozo-border bg-hozo-surface-sunken px-3 py-2'
const RULER_NAME = 'w-48 shrink-0 text-xs font-semibold text-hozo-text-muted'
const RULER_TICKS = 'flex flex-1 flex-row items-center justify-between'
const RULER_TICK = 'font-mono text-xs text-hozo-text-subtle'

const LIST_WRAP = 'flex min-w-full flex-col'
const ROW =
  'flex min-h-10 flex-row items-center gap-2 border-b border-hozo-border-subtle bg-hozo-surface px-3 py-2'
const ROW_SELECTED =
  'flex min-h-10 flex-row items-center gap-2 border-b border-hozo-border-subtle bg-hozo-accent-subtle px-3 py-2'

const NAME_CELL = 'flex w-48 shrink-0 flex-row items-center gap-1'
const DEPTH_0 = 'ps-0'
const DEPTH_1 = 'ps-4'
const DEPTH_2 = 'ps-8'
const DEPTH_3 = 'ps-12'
const DEPTH_4 = 'ps-16'

const TOGGLE_BTN =
  'inline-flex flex-row size-6 shrink-0 items-center justify-center rounded-hozo-inset border border-hozo-border bg-hozo-surface text-xs font-mono text-hozo-text-muted cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const LEAF_SPACER = 'w-6 shrink-0'

const SELECT_BTN =
  'flex min-h-8 min-w-0 flex-1 flex-row items-center gap-2 rounded-hozo-inset px-1 py-1 text-start cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const SPAN_LABEL = 'min-w-0 flex-1 text-xs font-medium text-hozo-text'
const SPAN_MARK = 'shrink-0 font-mono text-xs font-semibold text-hozo-text'
const SPAN_DURATION = 'shrink-0 font-mono text-xs text-hozo-text-muted'

const TRACK =
  'relative flex h-6 min-w-40 flex-1 flex-row items-center overflow-hidden rounded-hozo-inset bg-hozo-surface-raised'
const BAR_OK = 'absolute top-1 bottom-1 rounded-hozo-inset bg-hozo-accent web:forced-colors:border'
const BAR_WARN =
  'absolute top-1 bottom-1 rounded-hozo-inset bg-hozo-code-highlight web:forced-colors:border'
const BAR_ERROR =
  'absolute top-1 bottom-1 rounded-hozo-inset bg-hozo-danger web:forced-colors:border'
const BAR_RUNNING =
  'absolute top-1 bottom-1 rounded-hozo-inset bg-hozo-presence web:forced-colors:border'

const DETAIL_PANEL =
  'flex flex-col gap-2 border-t border-hozo-border bg-hozo-surface-sunken px-3 py-3'
const DETAIL_HEADER = 'flex flex-row flex-wrap items-center justify-between gap-2'
const DETAIL_TITLE = 'max-w-full web:wrap-anywhere text-sm font-semibold text-hozo-text'
const DETAIL_META = 'flex flex-row flex-wrap items-center gap-3'
const DETAIL_FACT = 'font-mono text-xs text-hozo-text-muted'
const DETAIL_TEXT = 'text-xs text-hozo-text-body'
const EMPTY = 'px-4 py-6 text-center text-sm text-hozo-text-muted'

type Focusable = { focus?: () => void }

function statusKey(status: TraceSpanStatus = 'ok'): keyof typeof hozoTraceWaterfallMessages {
  if (status === 'error') return 'hozo.traceWaterfall.statusError'
  if (status === 'warn') return 'hozo.traceWaterfall.statusWarn'
  if (status === 'running') return 'hozo.traceWaterfall.statusRunning'
  return 'hozo.traceWaterfall.statusOk'
}

/** So that a bar's status is not its colour alone. The button's name says it in words. */
function statusMark(status: TraceSpanStatus): string | null {
  if (status === 'error') return '×'
  if (status === 'warn') return '!'
  if (status === 'running') return '…'
  return null
}

function statusTone(status: TraceSpanStatus = 'ok'): 'accent' | 'danger' | 'neutral' {
  if (status === 'error') return 'danger'
  if (status === 'running') return 'accent'
  return 'neutral'
}

function SpanRow({
  row,
  selected,
  onToggleCollapse,
  onSelect,
  toggleRef,
}: {
  row: TraceWaterfallRow
  selected: boolean
  onToggleCollapse: (id: string) => void
  onSelect: (span: TraceSpan) => void
  toggleRef?: (node: Focusable | null) => void
}) {
  const say = useHozoMessage(hozoTraceWaterfallMessages)
  const { span } = row
  const status = span.status ?? 'ok'
  const clampedDepth = Math.min(row.depth, 4)
  const mark = statusMark(status)

  return (
    <View className={selected ? ROW_SELECTED : ROW}>
      <View
        className={cx(
          NAME_CELL,
          clampedDepth === 0
            ? DEPTH_0
            : clampedDepth === 1
              ? DEPTH_1
              : clampedDepth === 2
                ? DEPTH_2
                : clampedDepth === 3
                  ? DEPTH_3
                  : DEPTH_4,
        )}
      >
        {row.hasChildren ? (
          <Pressable
            ref={toggleRef}
            className={TOGGLE_BTN}
            accessibilityRole="button"
            accessibilityLabel={say(
              row.collapsed ? 'hozo.traceWaterfall.expand' : 'hozo.traceWaterfall.collapse',
              { label: span.label },
            )}
            accessibilityState={{ expanded: !row.collapsed }}
            onPress={() => onToggleCollapse(span.id)}
          >
            <Text>{row.collapsed ? '+' : '-'}</Text>
          </Pressable>
        ) : (
          <View className={LEAF_SPACER} />
        )}
        <Pressable
          className={SELECT_BTN}
          accessibilityRole="button"
          aria-pressed={selected}
          accessibilityLabel={say('hozo.traceWaterfall.span', {
            label: span.label,
            status: say(statusKey(status)),
            duration: formatTraceDuration(span.durationMs),
            offset: formatTraceDuration(row.relativeStartMs),
          })}
          onPress={() => onSelect(span)}
        >
          {mark ? (
            <Text className={SPAN_MARK} aria-hidden>
              {mark}
            </Text>
          ) : null}
          <Text className={SPAN_LABEL} numberOfLines={1}>
            {span.label}
          </Text>
          <Text className={SPAN_DURATION}>{formatTraceDuration(span.durationMs)}</Text>
        </Pressable>
      </View>

      <View className={TRACK} aria-hidden={true}>
        {status === 'error' ? (
          <View
            className={BAR_ERROR}
            style={{ insetInlineStart: `${row.offsetPercent}%`, width: `${row.widthPercent}%` }}
          />
        ) : status === 'warn' ? (
          <View
            className={BAR_WARN}
            style={{ insetInlineStart: `${row.offsetPercent}%`, width: `${row.widthPercent}%` }}
          />
        ) : status === 'running' ? (
          <View
            className={BAR_RUNNING}
            style={{ insetInlineStart: `${row.offsetPercent}%`, width: `${row.widthPercent}%` }}
          />
        ) : (
          <View
            className={BAR_OK}
            style={{ insetInlineStart: `${row.offsetPercent}%`, width: `${row.widthPercent}%` }}
          />
        )}
      </View>
    </View>
  )
}

export function HozoTraceWaterfall({
  spans,
  title,
  selectedId: controlledSelectedId,
  defaultSelectedId = null,
  onSelectSpan,
  accessibilityLabel,
  emptyMessage,
  className,
}: HozoTraceWaterfallProps) {
  const say = useHozoMessage(hozoTraceWaterfallMessages)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [onlyErrors, setOnlyErrors] = useState(false)
  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string | null>(
    defaultSelectedId,
  )
  // Pressing Expand all unmounts itself; return keyboard focus to the first
  // newly-expanded parent toggle so focus does not fall back to the document.
  const toggleButtons = useRef<Map<string, Focusable>>(new Map())
  const pendingFocusId = useRef<string | null>(null)

  useEffect(() => {
    const id = pendingFocusId.current
    if (!id) return
    pendingFocusId.current = null
    toggleButtons.current.get(id)?.focus?.()
  })

  const activeSelectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : uncontrolledSelectedId

  // The filter has no button once the last error is gone, so it must not go on
  // hiding every span then. A trace that is still running gets there by itself.
  const filtering = useMemo(
    () => onlyErrors && spans.some((span) => span.status === 'error'),
    [spans, onlyErrors],
  )
  const layout = useMemo(
    () => layoutTraceWaterfall(spans, { collapsedIds: collapsed, onlyErrors: filtering }),
    [spans, collapsed, filtering],
  )
  const ticks = useMemo(() => traceScaleTicks(layout.totalDurationMs, 4), [layout.totalDurationMs])

  const selectedRow = useMemo(
    () => layout.rows.find((row) => row.span.id === activeSelectedId) ?? null,
    [layout.rows, activeSelectedId],
  )
  // Only offer Expand all when at least one visible row is collapsed: a stale
  // id from a previous trace must not leave an inert button in the header.
  const firstCollapsedId = useMemo(
    () => layout.rows.find((row) => row.collapsed)?.span.id ?? null,
    [layout.rows],
  )

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const handleSelect = (span: TraceSpan) => {
    const nextId = activeSelectedId === span.id ? null : span.id
    if (controlledSelectedId === undefined) setUncontrolledSelectedId(nextId)
    onSelectSpan?.(nextId ? span : null)
  }

  const label =
    accessibilityLabel ??
    (title ? say('hozo.traceWaterfall.labelNamed', { title }) : say('hozo.traceWaterfall.label'))

  return (
    <Section accessibilityLabel={label} className={cx(FRAME, className)}>
      <View className={HEADER}>
        <View className={HEADER_LEFT}>
          {title ? <Text className={HEADER_TITLE}>{title}</Text> : null}
          <HozoBadge tone="neutral">
            {say(
              layout.totalSpans === 1 ? 'hozo.traceWaterfall.oneSpan' : 'hozo.traceWaterfall.spans',
              { count: layout.totalSpans },
            )}
          </HozoBadge>
          <HozoBadge tone="accent">{formatTraceDuration(layout.totalDurationMs)}</HozoBadge>
          {layout.errorCount > 0 ? (
            <HozoBadge tone="danger">
              {say(
                layout.errorCount === 1
                  ? 'hozo.traceWaterfall.oneError'
                  : 'hozo.traceWaterfall.errors',
                { count: layout.errorCount },
              )}
            </HozoBadge>
          ) : null}
        </View>
        <View className={CONTROLS}>
          {layout.errorCount > 0 ? (
            <HozoButton
              size="sm"
              tone={onlyErrors ? 'danger' : 'neutral'}
              aria-pressed={onlyErrors}
              onPress={() => setOnlyErrors((value) => !value)}
            >
              {say('hozo.traceWaterfall.errorsOnly')}
            </HozoButton>
          ) : null}
          {firstCollapsedId ? (
            <HozoButton
              size="sm"
              tone="neutral"
              onPress={() => {
                pendingFocusId.current = firstCollapsedId
                setCollapsed([])
              }}
            >
              {say('hozo.traceWaterfall.expandAll')}
            </HozoButton>
          ) : null}
        </View>
      </View>

      {layout.rows.length === 0 ? (
        <Text className={EMPTY}>{emptyMessage ?? say('hozo.traceWaterfall.empty')}</Text>
      ) : (
        <ScrollView horizontal>
          <View className={LIST_WRAP}>
            <View className={RULER} aria-hidden={true}>
              <Text className={RULER_NAME}>{say('hozo.traceWaterfall.spanHeading')}</Text>
              <View className={RULER_TICKS}>
                {ticks.map((tick) => (
                  <Text key={`tick-${tick.percent}`} className={RULER_TICK}>
                    {tick.label}
                  </Text>
                ))}
              </View>
            </View>
            {layout.rows.map((row) => (
              <SpanRow
                key={row.span.id}
                row={row}
                selected={row.span.id === activeSelectedId}
                onToggleCollapse={toggleCollapse}
                onSelect={handleSelect}
                toggleRef={(node) => {
                  if (node) toggleButtons.current.set(row.span.id, node)
                  else toggleButtons.current.delete(row.span.id)
                }}
              />
            ))}
          </View>
        </ScrollView>
      )}

      {selectedRow ? (
        <View className={DETAIL_PANEL} role="status" aria-live="polite">
          <View className={DETAIL_HEADER}>
            <Text className={DETAIL_TITLE}>{selectedRow.span.label}</Text>
            <HozoBadge tone={statusTone(selectedRow.span.status)}>
              {say(statusKey(selectedRow.span.status))}
            </HozoBadge>
          </View>
          <View className={DETAIL_META}>
            <Text className={DETAIL_FACT}>
              {say('hozo.traceWaterfall.start', {
                time: formatTraceDuration(selectedRow.relativeStartMs),
              })}
            </Text>
            <Text className={DETAIL_FACT}>
              {say('hozo.traceWaterfall.duration', {
                time: formatTraceDuration(selectedRow.span.durationMs),
              })}
            </Text>
            <Text className={DETAIL_FACT}>
              {say('hozo.traceWaterfall.self', {
                time: formatTraceDuration(selectedRow.selfDurationMs),
              })}
            </Text>
            {selectedRow.span.group ? (
              <Text className={DETAIL_FACT}>
                {say('hozo.traceWaterfall.group', { group: selectedRow.span.group })}
              </Text>
            ) : null}
          </View>
          {selectedRow.span.detail ? (
            <Text className={DETAIL_TEXT}>{selectedRow.span.detail}</Text>
          ) : null}
        </View>
      ) : null}
    </Section>
  )
}

export { HozoTraceWaterfall as TraceWaterfall, type HozoTraceWaterfallProps as TraceWaterfallProps }
