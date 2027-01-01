// The part of a sortable list that has no platform in it (RFC 023): where a
// lifted row would land, how far every other row has to slide to make room,
// what a key does, and which action a screen reader is offered.
//
// Rows are measured as rectangles and found by their centres, not counted
// by index, so a column, a row and a grid share one notion of "where".

import type { HozoMessageParams } from './i18n.ts'
import type { HozoBaseMessageKey } from './messages/base.ts'

/** A row's box, in any coordinate space shared by all rows of one list. */
export interface SortableRect {
  x: number
  y: number
  width: number
  height: number
}

/** A distance or a position, in the same space as the rectangles. */
export interface SortablePoint {
  x: number
  y: number
}

/**
 * How the app lays the rows out: one under another, side by side, or in rows
 * that wrap. The list has to be told; its rectangles alone cannot say what a
 * single row of a grid is.
 */
export type SortableLayout = 'vertical' | 'horizontal' | 'grid'

/** `items` with the element at `from` moved to `to`; a new array. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice()
  if (from < 0 || from >= next.length) return next
  const [moved] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, moved as T)
  return next
}

export type Axis = 'x' | 'y'

export const start = (rect: SortableRect, axis: Axis) => (axis === 'y' ? rect.y : rect.x)
export const size = (rect: SortableRect, axis: Axis) => (axis === 'y' ? rect.height : rect.width)
export const centre = (rect: SortableRect, axis: Axis) => start(rect, axis) + size(rect, axis) / 2

/** Right to left, the first row is the rightmost. */
export const mirrored = (rects: readonly SortableRect[]) => {
  const first = rects[0]
  const last = rects.at(-1)
  return first !== undefined && last !== undefined && last.x < first.x
}

export const mirror = (rect: SortableRect): SortableRect => ({ ...rect, x: -rect.x - rect.width })

/** The number of other rows whose centre the lifted one has passed. */
function passed(rects: readonly SortableRect[], from: number, delta: number, axis: Axis) {
  const at = centre(rects[from] as SortableRect, axis) + delta
  return rects.filter((rect, index) => index !== from && centre(rect, axis) < at).length
}

/** The slot whose centre the lifted row is nearest; its own, when two are as near. */
export function nearest(rects: readonly SortableRect[], from: number, delta: SortablePoint) {
  const lifted = rects[from] as SortableRect
  const x = centre(lifted, 'x') + delta.x
  const y = centre(lifted, 'y') + delta.y
  const distance = (rect: SortableRect) => Math.hypot(centre(rect, 'x') - x, centre(rect, 'y') - y)
  return rects.reduce(
    (best, rect, index) => (distance(rect) < distance(rects[best] as SortableRect) ? index : best),
    from,
  )
}

/**
 * Where the row lifted from `from` lands when it has been dragged by `delta`.
 * In a line, past every row whose centre it has crossed; in a grid, in the
 * slot it is nearest. `rects` are in the list's current order, measured when
 * the row was lifted.
 */
export function sortableDropIndex(
  rects: readonly SortableRect[],
  from: number,
  delta: SortablePoint,
  layout: SortableLayout = 'vertical',
): number {
  if (!rects[from]) return from
  if (layout === 'grid') return nearest(rects, from, delta)
  if (layout === 'vertical') return passed(rects, from, delta.y, 'y')
  return mirrored(rects)
    ? passed(rects.map(mirror), from, -delta.x, 'x')
    : passed(rects, from, delta.x, 'x')
}

/** Rows in a line keep the gaps between slots, whatever their sizes. */
function offsetsInLine(rects: readonly SortableRect[], order: readonly number[], axis: Axis) {
  const offsets = rects.map(() => 0)
  let position = start(rects[0] as SortableRect, axis)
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

/**
 * How far each row, by its current index, slides when the row at `from` moves
 * to `to`. In a line, rows of different sizes land where the browser or Yoga
 * would put them once the new order renders. In a grid each takes the place
 * of the slot it moves to, which is exact when the cells are one size; where
 * they are not, the list settles the difference when it renders the order.
 */
export function sortableOffsets(
  rects: readonly SortableRect[],
  from: number,
  to: number,
  layout: SortableLayout = 'vertical',
): SortablePoint[] {
  if (from === to || !rects[from]) return rects.map(() => ({ x: 0, y: 0 }))
  const order = moveItem(
    rects.map((_, index) => index),
    from,
    to,
  )
  if (layout === 'vertical') return offsetsInLine(rects, order, 'y').map((y) => ({ x: 0, y }))
  if (layout === 'horizontal') {
    return mirrored(rects)
      ? offsetsInLine(rects.map(mirror), order, 'x').map((x) => ({ x: x === 0 ? 0 : -x, y: 0 }))
      : offsetsInLine(rects, order, 'x').map((x) => ({ x, y: 0 }))
  }
  return rects.map((rect, index) => {
    const slot = rects[order.indexOf(index)] as SortableRect
    return { x: slot.x - rect.x, y: slot.y - rect.y }
  })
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

/** A move by one: along the order, or in a grid to the line above or below. */
export type SortableStep = 'previous' | 'next' | 'up' | 'down'

export type SortableKeyAction =
  | 'lift'
  | 'drop'
  | 'cancel'
  | 'previousList'
  | 'nextList'
  | SortableStep

const steps: Record<SortableLayout, Record<string, SortableStep | undefined>> = {
  vertical: { ArrowUp: 'previous', ArrowDown: 'next' },
  horizontal: { ArrowLeft: 'previous', ArrowRight: 'next' },
  grid: { ArrowLeft: 'previous', ArrowRight: 'next', ArrowUp: 'up', ArrowDown: 'down' },
}

const opposite: Record<string, string> = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }

/**
 * What a key on a handle does. `consume` says whether the key stops there:
 * Tab drops the row and still moves focus, so it is the one action that is
 * not consumed. Left and right follow the writing direction. `[` and `]` take
 * a lifted row to the list before or after, for the caller to ignore where
 * there is none.
 */
export function sortableKeyAction(
  event: { key: string; altKey?: boolean },
  lifted: boolean,
  layout: SortableLayout = 'vertical',
  rtl = false,
): { action: SortableKeyAction; consume: boolean } | undefined {
  const step = steps[layout][(rtl && opposite[event.key]) || event.key]
  if (step) return lifted || event.altKey ? { action: step, consume: true } : undefined
  if (event.key === ' ' || event.key === 'Enter') {
    return { action: lifted ? 'drop' : 'lift', consume: true }
  }
  if (lifted && event.key === '[') return { action: 'previousList', consume: true }
  if (lifted && event.key === ']') return { action: 'nextList', consume: true }
  if (lifted && event.key === 'Escape') return { action: 'cancel', consume: true }
  if (lifted && event.key === 'Tab') return { action: 'drop', consume: false }
  return undefined
}

/**
 * Where one step from the slot at `index` leads, kept inside the list. Up and
 * down go to the slot straight above or below, or the nearest one to that
 * when the last line of a grid is short.
 */
export function sortableStep(
  index: number,
  step: SortableStep,
  rects: readonly SortableRect[],
): number {
  if (step === 'previous') return clamp(index - 1, rects.length)
  if (step === 'next') return clamp(index + 1, rects.length)
  const here = rects[index]
  if (!here) return index
  // How far past this cell's edge another begins; negative beside it, however
  // tall either is.
  const away = (rect: SortableRect) =>
    step === 'down' ? rect.y - (here.y + here.height) : here.y - (rect.y + rect.height)
  const aside = (rect: SortableRect) => Math.abs(centre(rect, 'x') - centre(here, 'x'))
  // Half a pixel of slack: fractional boxes of touching lines can overlap.
  const beyond = rects.filter((rect) => away(rect) > -0.5)
  if (beyond.length === 0) return index
  const closest = beyond.reduce((a, b) => (away(b) < away(a) ? b : a))
  // The rest of that line: whatever is not clear of its closest cell.
  const end = away(closest) + closest.height - 0.5
  let best = index
  rects.forEach((rect, at) => {
    if (away(rect) <= -0.5 || away(rect) >= end) return
    if (best === index || aside(rect) < aside(rects[best] as SortableRect)) best = at
  })
  return best
}

export type SortableActionName = 'moveUp' | 'moveDown' | 'moveToTop' | 'moveToBottom'

const actionLabels: Record<SortableActionName, HozoBaseMessageKey> = {
  moveUp: 'hozo.sortable.moveUp',
  moveDown: 'hozo.sortable.moveDown',
  moveToTop: 'hozo.sortable.moveToTop',
  moveToBottom: 'hozo.sortable.moveToBottom',
}

/** Side by side or in a grid, the one before is not above. */
const inOrderLabels: Record<SortableActionName, HozoBaseMessageKey> = {
  moveUp: 'hozo.sortable.moveEarlier',
  moveDown: 'hozo.sortable.moveLater',
  moveToTop: 'hozo.sortable.moveToStart',
  moveToBottom: 'hozo.sortable.moveToEnd',
}

/**
 * The accessibility actions a row at `index` offers: only the ones that
 * would move it, so a screen reader never lists a move that does nothing.
 */
export function sortableActions(
  index: number,
  count: number,
  layout: SortableLayout = 'vertical',
): { name: SortableActionName; label: HozoBaseMessageKey }[] {
  const names: SortableActionName[] = []
  if (index > 0) names.push('moveUp', 'moveToTop')
  if (index < count - 1) names.push('moveDown', 'moveToBottom')
  const labels = layout === 'vertical' ? actionLabels : inOrderLabels
  return names.map((name) => ({ name, label: labels[name] }))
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

const announcements: Record<SortableEvent, HozoBaseMessageKey> = {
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
): { key: HozoBaseMessageKey; params: HozoMessageParams } {
  return { key: announcements[event], params: { label, position: index + 1, count } }
}
