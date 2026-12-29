/**
 * Pure timeline layout model for `TraceWaterfall` (#3176).
 *
 * Builds a deterministic depth-first hierarchy from flat span arrays,
 * calculates normalized bar percentages, self durations, and time-axis ticks,
 * and filters collapsed subtrees or error-only views without DOM dependencies.
 */

export type TraceSpanStatus = 'ok' | 'warn' | 'error' | 'running'

export interface TraceSpan {
  id: string
  parentId?: string
  label: string
  /** Start timestamp in milliseconds (relative or epoch). */
  startMs: number
  /** Span duration in milliseconds (>= 0). */
  durationMs: number
  status?: TraceSpanStatus
  /** Optional category/service/job group name. */
  group?: string
  /** Optional free-form detail text shown when the span is selected. */
  detail?: string
}

export interface TraceWaterfallRow {
  span: TraceSpan
  depth: number
  hasChildren: boolean
  childCount: number
  collapsed: boolean
  /** Start offset relative to trace origin in milliseconds. */
  relativeStartMs: number
  /** Span duration minus direct children duration (clamped to >= 0). */
  selfDurationMs: number
  /** Horizontal bar offset percentage in [0, 100]. */
  offsetPercent: number
  /** Horizontal bar width percentage in [minWidthPercent, 100 - offsetPercent]. */
  widthPercent: number
}

export interface TraceWaterfallLayout {
  rows: TraceWaterfallRow[]
  originMs: number
  endMs: number
  totalDurationMs: number
  totalSpans: number
  errorCount: number
}

export interface TraceWaterfallLayoutOptions {
  collapsedIds?: ReadonlySet<string> | readonly string[]
  onlyErrors?: boolean
  /** Minimum visible bar width percentage so tiny spans stay visible. Defaults to 1.5. */
  minBarPercent?: number
}

function toSet(ids?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  if (!ids) return new Set()
  return ids instanceof Set ? ids : new Set(ids)
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min
  return Math.min(Math.max(value, min), max)
}

/** Formats milliseconds into a compact human-readable duration (`0.4 ms`, `128 ms`, `2.35 s`, `1m 12s`). */
export function formatTraceDuration(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0
  if (safe === 0) return '0 ms'
  if (safe < 1) return `${safe.toFixed(1)} ms`
  if (safe < 1000) return `${Math.round(safe)} ms`
  if (safe < 60_000) return `${(safe / 1000).toFixed(2)} s`
  const minutes = Math.floor(safe / 60_000)
  const seconds = Math.round((safe % 60_000) / 1000)
  return `${minutes}m ${seconds}s`
}

/** Computes evenly spaced ruler tick labels across `totalDurationMs`. */
export function traceScaleTicks(
  totalDurationMs: number,
  segments = 4,
): Array<{ percent: number; label: string }> {
  const count = Math.max(1, Math.floor(segments))
  const safeTotal = Number.isFinite(totalDurationMs) ? Math.max(0, totalDurationMs) : 0
  const ticks: Array<{ percent: number; label: string }> = []
  for (let i = 0; i <= count; i++) {
    const ratio = i / count
    ticks.push({
      percent: Math.round(ratio * 100),
      label: formatTraceDuration(safeTotal * ratio),
    })
  }
  return ticks
}

/**
 * Lays out hierarchical spans into visible waterfall rows with normalized
 * percentage coordinates and self-time metrics.
 */
export function layoutTraceWaterfall(
  spans: readonly TraceSpan[],
  options: TraceWaterfallLayoutOptions = {},
): TraceWaterfallLayout {
  if (spans.length === 0) {
    return {
      rows: [],
      originMs: 0,
      endMs: 0,
      totalDurationMs: 0,
      totalSpans: 0,
      errorCount: 0,
    }
  }

  const collapsedSet = toSet(options.collapsedIds)
  const minBarPercent = clamp(options.minBarPercent ?? 1.5, 0.5, 10)
  const byId = new Map<string, TraceSpan>()
  let originMs = Number.POSITIVE_INFINITY
  let endMs = Number.NEGATIVE_INFINITY
  let errorCount = 0

  for (const span of spans) {
    byId.set(span.id, span)
    const start = Number.isFinite(span.startMs) ? span.startMs : 0
    const dur = Number.isFinite(span.durationMs) ? Math.max(0, span.durationMs) : 0
    if (start < originMs) originMs = start
    if (start + dur > endMs) endMs = start + dur
    if (span.status === 'error') errorCount++
  }

  if (!Number.isFinite(originMs)) originMs = 0
  if (!Number.isFinite(endMs) || endMs < originMs) endMs = originMs
  const totalDurationMs = endMs - originMs

  // Group children by parentId; spans with missing/self parentId become roots.
  const childrenByParent = new Map<string | null, TraceSpan[]>()
  for (const span of spans) {
    const parentKey =
      span.parentId && span.parentId !== span.id && byId.has(span.parentId) ? span.parentId : null
    const list = childrenByParent.get(parentKey)
    if (list) list.push(span)
    else childrenByParent.set(parentKey, [span])
  }

  // Sort siblings chronologically by startMs, keeping input order as tiebreaker.
  for (const siblings of childrenByParent.values()) {
    siblings.sort((a, b) => a.startMs - b.startMs)
  }

  // If filtering to errors only, retain error spans and their ancestors so tree context stays intact.
  let includeIds: Set<string> | null = null
  if (options.onlyErrors) {
    includeIds = new Set<string>()
    for (const span of spans) {
      if (span.status !== 'error') continue
      let cursor: TraceSpan | undefined = span
      const guard = new Set<string>()
      while (cursor && !guard.has(cursor.id)) {
        guard.add(cursor.id)
        includeIds.add(cursor.id)
        cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined
      }
    }
  }

  const rows: TraceWaterfallRow[] = []
  const visited = new Set<string>()
  const markSubtreeVisited = (parentId: string) => {
    const children = childrenByParent.get(parentId)
    if (!children) return
    for (const child of children) {
      if (visited.has(child.id)) continue
      visited.add(child.id)
      markSubtreeVisited(child.id)
    }
  }

  const walk = (parentKey: string | null, depth: number) => {
    const siblings = childrenByParent.get(parentKey)
    if (!siblings) return
    for (const span of siblings) {
      if (visited.has(span.id)) continue
      if (includeIds && !includeIds.has(span.id)) continue
      visited.add(span.id)

      const rawChildren = childrenByParent.get(span.id) ?? []
      const visibleChildren = includeIds
        ? rawChildren.filter((child) => includeIds.has(child.id))
        : rawChildren
      const hasChildren = visibleChildren.length > 0
      const isCollapsed = hasChildren && collapsedSet.has(span.id)

      const start = Number.isFinite(span.startMs) ? span.startMs : originMs
      const duration = Number.isFinite(span.durationMs) ? Math.max(0, span.durationMs) : 0
      const directChildTime = rawChildren.reduce(
        (sum, child) =>
          sum + (Number.isFinite(child.durationMs) ? Math.max(0, child.durationMs) : 0),
        0,
      )
      const selfDurationMs = Math.max(0, duration - directChildTime)
      const relativeStartMs = Math.max(0, start - originMs)

      const rawOffset = totalDurationMs > 0 ? (relativeStartMs / totalDurationMs) * 100 : 0
      const offsetPercent = clamp(Math.round(rawOffset * 100) / 100, 0, 100 - minBarPercent)
      const rawWidth = totalDurationMs > 0 ? (duration / totalDurationMs) * 100 : 100
      const widthPercent = clamp(
        Math.round(rawWidth * 100) / 100,
        minBarPercent,
        Math.max(minBarPercent, 100 - offsetPercent),
      )

      rows.push({
        span,
        depth,
        hasChildren,
        childCount: visibleChildren.length,
        collapsed: isCollapsed,
        relativeStartMs,
        selfDurationMs,
        offsetPercent,
        widthPercent,
      })

      if (hasChildren) {
        if (isCollapsed) markSubtreeVisited(span.id)
        else walk(span.id, depth + 1)
      }
    }
  }

  walk(null, 0)

  // Guard against parent cycles by surfacing any unvisited spans at root depth.
  for (const span of spans) {
    if (visited.has(span.id)) continue
    if (includeIds && !includeIds.has(span.id)) continue
    walk(span.parentId ?? null, 0)
  }

  return {
    rows,
    originMs,
    endMs,
    totalDurationMs,
    totalSpans: spans.length,
    errorCount,
  }
}
