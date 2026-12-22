// Platform-neutral geometry for a windowed vertical SortableList (RFC 023,
// #2727): which rows to mount around the viewport plus any pinned active row,
// where a dragged row lands, how far each mounted row slides, and where to
// scroll to keep a keyboard- or screen-reader-moved row on screen.
//
// All rows share one fixed `rowHeight`, so every calculation is O(1) without
// measuring offscreen rows or allocating arrays proportional to `count`.

import type { SortableStep } from './sortable-model.ts'

/** The slice of a windowed sortable list that should be mounted. */
export interface SortableWindowRange {
  /** First index in the visible + overscan window, inclusive. */
  start: number
  /** Index past the visible + overscan window, exclusive. */
  end: number
  /** Sorted unique indices to mount: `[start, end)` plus any pinned indices in bounds. */
  indices: number[]
}

const clampIndex = (index: number, count: number) => Math.max(0, Math.min(index, count - 1))

/** Total content height of a windowed vertical list with fixed `rowHeight`. */
export function sortableWindowTotalHeight(count: number, rowHeight: number): number {
  if (count <= 0 || rowHeight <= 0) return 0
  return count * rowHeight
}

/**
 * Which row indices to mount for a viewport at `scrollOffset` of height
 * `viewportHeight`, padded by `overscan` rows on each side. Any valid index in
 * `pinned` (such as a row lifted by pointer or keyboard) stays mounted even
 * after it scrolls outside the window, so pointer capture and focus survive.
 */
export function sortableWindowRange(
  count: number,
  rowHeight: number,
  scrollOffset: number,
  viewportHeight: number,
  overscan = 5,
  pinned: readonly number[] = [],
): SortableWindowRange {
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0, indices: [] }
  const safeOffset = Math.max(0, scrollOffset)
  const safeViewport = Math.max(0, viewportHeight)
  const safeOverscan = Math.max(0, Math.floor(overscan))
  const firstVisible = Math.floor(safeOffset / rowHeight)
  const lastVisible = Math.ceil((safeOffset + safeViewport) / rowHeight)
  const start = Math.max(0, Math.min(firstVisible - safeOverscan, count))
  const end = Math.max(start, Math.min(lastVisible + safeOverscan, count))

  const before: number[] = []
  const after: number[] = []
  for (const index of pinned) {
    if (!Number.isInteger(index) || index < 0 || index >= count) continue
    if (index < start) before.push(index)
    else if (index >= end) after.push(index)
  }

  const indices: number[] = []
  if (before.length > 0) {
    before.sort((a, b) => a - b)
    for (const index of before) {
      if (indices.at(-1) !== index) indices.push(index)
    }
  }
  for (let index = start; index < end; index++) indices.push(index)
  if (after.length > 0) {
    after.sort((a, b) => a - b)
    for (const index of after) {
      if (indices.at(-1) !== index) indices.push(index)
    }
  }

  return { start, end, indices }
}

/**
 * Where a row lifted from `from` lands when dragged vertically by `deltaY` in a
 * fixed-height list. Matches `sortableDropIndex` for equal-height rows: past
 * every other row whose centre it has crossed.
 */
export function sortableWindowDropIndex(
  count: number,
  rowHeight: number,
  from: number,
  deltaY: number,
): number {
  if (count <= 0 || rowHeight <= 0 || from < 0 || from >= count) return from
  const position = from + deltaY / rowHeight
  const below = Math.max(0, Math.min(Math.ceil(position), count))
  return clampIndex(from < position ? below - 1 : below, count)
}

/**
 * Vertical translation for the row at `index` while the row at `from` would
 * land at `to`. Matches `sortableOffsets` for equal-height vertical rows in
 * O(1) without allocating an offset array for the whole list.
 */
export function sortableWindowRowOffset(
  index: number,
  from: number,
  to: number,
  rowHeight: number,
): number {
  if (from === to || rowHeight <= 0) return 0
  if (index === from) return (to - from) * rowHeight
  if (from < to && index > from && index <= to) return -rowHeight
  if (to < from && index >= to && index < from) return rowHeight
  return 0
}

/**
 * Next index for one keyboard step in a windowed vertical list, clamped inside
 * `[0, count - 1]`, without allocating a rectangle per row.
 */
export function sortableWindowStep(index: number, step: SortableStep, count: number): number {
  if (count <= 0) return 0
  if (step === 'previous' || step === 'up') return clampIndex(index - 1, count)
  if (step === 'next' || step === 'down') return clampIndex(index + 1, count)
  return clampIndex(index, count)
}

/**
 * Minimal scroll offset that shows the row at `index` inside a viewport of
 * `viewportHeight`. Returns `scrollOffset` (clamped) when the row is already
 * fully visible; a row taller than the viewport aligns to its top edge.
 */
export function sortableWindowRevealOffset(
  scrollOffset: number,
  viewportHeight: number,
  index: number,
  rowHeight: number,
  totalCount?: number,
): number {
  const clampScroll = (offset: number) => {
    const max =
      totalCount !== undefined && totalCount >= 0
        ? Math.max(0, totalCount * rowHeight - Math.max(0, viewportHeight))
        : Number.POSITIVE_INFINITY
    return Math.max(0, Math.min(offset, max))
  }
  if (viewportHeight <= 0 || rowHeight <= 0) return clampScroll(scrollOffset)
  const rowStart = index * rowHeight
  const rowEnd = rowStart + rowHeight
  if (rowStart < scrollOffset || rowHeight > viewportHeight) return clampScroll(rowStart)
  if (rowEnd > scrollOffset + viewportHeight) return clampScroll(rowEnd - viewportHeight)
  return clampScroll(scrollOffset)
}
