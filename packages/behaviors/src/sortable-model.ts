// The part of a sortable list that has no platform in it (RFC 023): where a
// lifted row would land, how far every other row has to slide to make room,
// what a key does, and which action a screen reader is offered.
//
// Rows are measured as rectangles and found by their centres, not counted
// by index, so a grid or a drop target can reuse this later without a second
// notion of "where". Only one axis is read today.

import type { HozoMessageKey, HozoMessageParams } from './i18n.ts'

/** A row's box, in any coordinate space shared by all rows of one list. */
export interface SortableRect {
  x: number
  y: number
  width: number
  height: number
}

export type SortableAxis = 'x' | 'y'

/** `items` with the element at `from` moved to `to`; a new array. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice()
  if (from < 0 || from >= next.length) return next
  const [moved] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, moved as T)
  return next
}

const start = (rect: SortableRect, axis: SortableAxis) => (axis === 'y' ? rect.y : rect.x)
const size = (rect: SortableRect, axis: SortableAxis) => (axis === 'y' ? rect.height : rect.width)
const centre = (rect: SortableRect, axis: SortableAxis) => start(rect, axis) + size(rect, axis) / 2

/**
 * Where the row lifted from `from` lands when it has been dragged `delta`
 * pixels along `axis`: the number of other rows whose centre it has passed.
 * `rects` are in the list's current order, measured when the row was lifted.
 */
export function sortableDropIndex(
  rects: readonly SortableRect[],
  from: number,
  delta: number,
  axis: SortableAxis = 'y',
): number {
  const lifted = rects[from]
  if (!lifted) return from
  const at = centre(lifted, axis) + delta
  let index = 0
  rects.forEach((rect, i) => {
    if (i !== from && centre(rect, axis) < at) index++
  })
  return index
}

/**
 * How far each row, by its current index, slides along `axis` when the row
 * at `from` moves to `to`. Rows keep the gaps between slots as measured, so
 * rows of different heights land where the browser or Yoga would put them
 * once the new order renders.
 */
export function sortableOffsets(
  rects: readonly SortableRect[],
  from: number,
  to: number,
  axis: SortableAxis = 'y',
): number[] {
  const offsets = rects.map(() => 0)
  const first = rects[0]
  if (!first || from === to || !rects[from]) return offsets
  const order = moveItem(
    rects.map((_, i) => i),
    from,
    to,
  )
  let position = start(first, axis)
  order.forEach((index, slot) => {
    const rect = rects[index] as SortableRect
    offsets[index] = position - start(rect, axis)
    const next = rects[slot + 1]
    const current = rects[slot] as SortableRect
    const gap = next ? start(next, axis) - (start(current, axis) + size(current, axis)) : 0
    position += size(rect, axis) + gap
  })
  return offsets
}

/** How near an edge a drag has to come before the list scrolls, in px. */
const SCROLL_EDGE = 48
/** How fast it scrolls with the pointer at the edge or past it, in px/s. */
const SCROLL_SPEED = 900

/**
 * How fast, in px/s, to scroll a view from `start` to `end` while a row is
 * dragged at `pointer`: zero away from the edges, faster the nearer one is,
 * negative towards the start. A short view gives at most a quarter of itself
 * to each edge, so that it keeps a middle where nothing scrolls.
 */
export function sortableScrollSpeed(pointer: number, start: number, end: number): number {
  const edge = Math.min(SCROLL_EDGE, (end - start) / 4)
  if (edge <= 0) return 0
  const depth = (distance: number) => Math.min(distance / edge, 1) * SCROLL_SPEED
  if (pointer < start + edge) return -depth(start + edge - pointer)
  if (pointer > end - edge) return depth(pointer - (end - edge))
  return 0
}

/** One row being moved: where it was lifted and where it would land. */
export interface SortableActive {
  key: string
  from: number
  to: number
  via: 'pointer' | 'keyboard'
}

/** What a drop asks the app to do: nothing when the row went back home. */
export interface SortableReorder {
  key: string
  from: number
  to: number
}

export function sortableReorder(active: SortableActive): SortableReorder | undefined {
  return active.from === active.to
    ? undefined
    : { key: active.key, from: active.from, to: active.to }
}

const clamp = (index: number, count: number) => Math.max(0, Math.min(index, count - 1))

export type SortableKeyAction = 'lift' | 'drop' | 'cancel' | 'previous' | 'next'

/**
 * What a key on a handle does. `consume` says whether the key stops there:
 * Tab drops the row and still moves focus, so it is the one action that is
 * not consumed.
 */
export function sortableKeyAction(
  event: { key: string; altKey?: boolean },
  lifted: boolean,
  axis: SortableAxis = 'y',
): { action: SortableKeyAction; consume: boolean } | undefined {
  const previous = axis === 'y' ? 'ArrowUp' : 'ArrowLeft'
  const next = axis === 'y' ? 'ArrowDown' : 'ArrowRight'
  if (event.key === previous && (lifted || event.altKey))
    return { action: 'previous', consume: true }
  if (event.key === next && (lifted || event.altKey)) return { action: 'next', consume: true }
  if (event.key === ' ' || event.key === 'Enter') {
    return { action: lifted ? 'drop' : 'lift', consume: true }
  }
  if (lifted && event.key === 'Escape') return { action: 'cancel', consume: true }
  if (lifted && event.key === 'Tab') return { action: 'drop', consume: false }
  return undefined
}

/** One step from `index`, kept inside the list. */
export function sortableStep(index: number, action: 'previous' | 'next', count: number): number {
  return clamp(index + (action === 'previous' ? -1 : 1), count)
}

export type SortableActionName = 'moveUp' | 'moveDown' | 'moveToTop' | 'moveToBottom'

const actionLabels: Record<SortableActionName, HozoMessageKey> = {
  moveUp: 'hozo.sortable.moveUp',
  moveDown: 'hozo.sortable.moveDown',
  moveToTop: 'hozo.sortable.moveToTop',
  moveToBottom: 'hozo.sortable.moveToBottom',
}

/**
 * The accessibility actions a row at `index` offers: only the ones that
 * would move it, so a screen reader never lists a move that does nothing.
 */
export function sortableActions(
  index: number,
  count: number,
): { name: SortableActionName; label: HozoMessageKey }[] {
  const names: SortableActionName[] = []
  if (index > 0) names.push('moveUp', 'moveToTop')
  if (index < count - 1) names.push('moveDown', 'moveToBottom')
  return names.map((name) => ({ name, label: actionLabels[name] }))
}

export function sortableActionTarget(name: string, index: number, count: number): number {
  switch (name) {
    case 'moveUp':
      return clamp(index - 1, count)
    case 'moveDown':
      return clamp(index + 1, count)
    case 'moveToTop':
      return 0
    case 'moveToBottom':
      return count - 1
    default:
      return index
  }
}

export type SortableEvent = 'lifted' | 'moved' | 'dropped' | 'cancelled'

const announcements: Record<SortableEvent, HozoMessageKey> = {
  lifted: 'hozo.sortable.lifted',
  moved: 'hozo.sortable.moved',
  dropped: 'hozo.sortable.dropped',
  cancelled: 'hozo.sortable.cancelled',
}

/** What to announce, as a message key and its parameters; positions count from 1. */
export function sortableAnnouncement(
  event: SortableEvent,
  label: string,
  index: number,
  count: number,
): { key: HozoMessageKey; params: HozoMessageParams } {
  return { key: announcements[event], params: { label, position: index + 1, count } }
}
