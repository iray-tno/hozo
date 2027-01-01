// The part of moving a row between sortable lists that has no platform in it
// (RFC 023 §9): which list a drag is over, where in it the row would go, how
// its rows make room, and what is offered and announced.

import type { HozoMessageParams } from './i18n.ts'
import type { HozoBaseMessageKey } from './messages/base.ts'
import {
  type Axis,
  centre,
  mirror,
  mirrored,
  nearest,
  type SortableLayout,
  type SortablePoint,
  type SortableRect,
  size,
  start,
} from './sortable-model.ts'

/** Where a row from another list would go, and what it does to the rows there. */
export interface SortableInsertion {
  /** How far each row of this list slides to make room. */
  offsets: SortablePoint[]
  /** The corner of the place it makes. */
  place: SortablePoint
}

/** How big the row is that comes in, and what it needs when no row shows it. */
export interface SortableIncoming {
  width: number
  height: number
  /** Space between rows, for a list with too few rows to measure it. */
  gap: number
  /** Where the first row goes in a list that has none: past its padding. */
  start: SortablePoint
}

/** The gaps between neighbouring rows, or what the caller knows of them. */
const gapOf = (rects: readonly SortableRect[], axis: Axis, fallback: number) => {
  const [first, second] = rects
  return first && second ? start(second, axis) - (start(first, axis) + size(first, axis)) : fallback
}

function insertInLine(
  rects: readonly SortableRect[],
  at: number,
  incoming: SortableIncoming,
  axis: Axis,
): SortableInsertion {
  const gap = gapOf(rects, axis, incoming.gap)
  const step = (axis === 'y' ? incoming.height : incoming.width) + gap
  const last = rects.at(-1)
  const along = rects[at]
    ? start(rects[at], axis)
    : last
      ? start(last, axis) + size(last, axis) + gap
      : incoming.start[axis]
  const across = rects[0] ?? incoming.start
  return {
    offsets: rects.map((_, index) => {
      const slide = index < at ? 0 : step
      return axis === 'y' ? { x: 0, y: slide } : { x: slide, y: 0 }
    }),
    place: axis === 'y' ? { x: across.x, y: along } : { x: along, y: across.y },
  }
}

/** The slot after a grid's last, which no cell is in yet. */
function nextSlot(rects: readonly SortableRect[], incoming: SortableIncoming): SortableRect {
  const last = rects.at(-1)
  const { width, height } = last ?? incoming
  if (!last) return { ...incoming.start, width, height }
  const below = rects.findIndex((rect) => rect.y >= (rects[0] as SortableRect).y + height)
  // One line so far: how many fit on it is the app's to know, so it goes on.
  if (below === -1) {
    const second = rects[1]
    const pitch = second ? second.x - (rects[0] as SortableRect).x : width + incoming.gap
    return { x: last.x + pitch, y: last.y, width, height }
  }
  const pitch = (rects[below] as SortableRect).y - (rects[0] as SortableRect).y
  const column = rects[rects.length % below] as SortableRect
  return { x: column.x, y: rects.length % below ? last.y : last.y + pitch, width, height }
}

/**
 * Make room at `at` for a row from another list. As for a move inside one
 * list, this is where the browser or Yoga would put the rows in a line, and
 * in a grid when the cells are one size.
 */
export function sortableInsertion(
  rects: readonly SortableRect[],
  at: number,
  incoming: SortableIncoming,
  layout: SortableLayout = 'vertical',
): SortableInsertion {
  if (layout === 'vertical') return insertInLine(rects, at, incoming, 'y')
  if (layout === 'horizontal') {
    if (!mirrored(rects)) return insertInLine(rects, at, incoming, 'x')
    const { offsets, place } = insertInLine(rects.map(mirror), at, incoming, 'x')
    return {
      offsets: offsets.map(({ x }) => ({ x: x === 0 ? 0 : -x, y: 0 })),
      place: { x: -place.x - incoming.width, y: place.y },
    }
  }
  const slots = [...rects, nextSlot(rects, incoming)]
  const place = slots[at] as SortableRect
  return {
    offsets: rects.map((rect, index) => {
      const slot = slots[index < at ? index : index + 1] as SortableRect
      return { x: slot.x - rect.x, y: slot.y - rect.y }
    }),
    place: { x: place.x, y: place.y },
  }
}

/** Where a row from another list, whose centre is at `at`, would go. */
export function sortableInsertIndex(
  rects: readonly SortableRect[],
  at: SortablePoint,
  incoming: SortableIncoming,
  layout: SortableLayout = 'vertical',
): number {
  if (layout === 'grid') {
    const slots = [...rects, nextSlot(rects, incoming)]
    const from = slots.length - 1
    const last = slots[from] as SortableRect
    return nearest(slots, from, { x: at.x - centre(last, 'x'), y: at.y - centre(last, 'y') })
  }
  if (layout === 'vertical') return rects.filter((rect) => centre(rect, 'y') < at.y).length
  return mirrored(rects)
    ? rects.filter((rect) => centre(rect, 'x') > at.x).length
    : rects.filter((rect) => centre(rect, 'x') < at.x).length
}

/**
 * Which of several lists a drag is over. Not only one it is inside of: an
 * empty list has no height, and a short column is dropped on well below its
 * last row. So a list in line with the pointer, above or below it for rows
 * that go down and beside it for a horizontal line, comes before a nearer
 * one that is not. The first wins a tie. -1 when there are none.
 *
 * A `target`, which is dropped on rather than into, has to be pointed at: it
 * counts only with the drag inside it, and then comes first.
 */
export function sortableNearestList(
  lists: readonly { box: SortableRect; layout: SortableLayout; target?: boolean }[],
  at: SortablePoint,
): number {
  const outside = (box: SortableRect, axis: Axis) =>
    Math.max(start(box, axis) - at[axis], 0, at[axis] - start(box, axis) - size(box, axis))
  const inside = lists.findIndex(
    ({ box, target }) => target && outside(box, 'x') === 0 && outside(box, 'y') === 0,
  )
  if (inside !== -1) return inside
  let best = -1
  let least = { across: Number.POSITIVE_INFINITY, distance: Number.POSITIVE_INFINITY }
  lists.forEach(({ box, layout, target }, index) => {
    if (target) return
    const x = outside(box, 'x')
    const y = outside(box, 'y')
    const next = {
      across: (layout === 'horizontal' ? y : x) > 0 ? 1 : 0,
      distance: Math.hypot(x, y),
    }
    if (
      next.across < least.across ||
      (next.across === least.across && next.distance < least.distance)
    ) {
      best = index
      least = next
    }
  })
  return best
}

/** A row that was dropped on a target. */
export interface SortableDrop {
  key: string
  from: { list: string; index: number }
}

/** A row that went from one list of a scope to another. */
export interface SortableMove {
  key: string
  from: { list: string; index: number }
  /** The index it has once it is in the list, so from 0 to that list's length. */
  to: { list: string; index: number }
}

const TO_LIST = 'moveToList:'

/** The action that takes a row to another list or target, named by its id. */
export const sortableListAction = (list: string, target = false) => ({
  name: `${TO_LIST}${list}`,
  label: target ? ('hozo.sortable.dropOnTarget' as const) : ('hozo.sortable.moveToList' as const),
})

/** The list an action goes to, if it is one that does. */
export const sortableListActionTarget = (name: string): string | undefined =>
  name.startsWith(TO_LIST) ? name.slice(TO_LIST.length) : undefined

/** What to announce when a row goes to, or is dropped in, another list. */
export function sortableListAnnouncement(
  event: 'moved' | 'dropped',
  label: string,
  lists: { from: string; to: string },
  index: number,
  count: number,
): { key: HozoBaseMessageKey; params: HozoMessageParams } {
  return {
    key: event === 'moved' ? 'hozo.sortable.movedToList' : 'hozo.sortable.droppedInList',
    params: { label, ...lists, position: index + 1, count },
  }
}

/** What to announce when a row is over, or is dropped on, a target. */
export const sortableTargetAnnouncement = (
  event: 'moved' | 'dropped',
  label: string,
  target: string,
): { key: HozoBaseMessageKey; params: HozoMessageParams } => ({
  key: event === 'moved' ? 'hozo.sortable.overTarget' : 'hozo.sortable.droppedOnTarget',
  params: { label, target },
})
