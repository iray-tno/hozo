// A change of order the app made itself: an undo, a "sort" button, a shortcut
// in a row's own field (#2777).

import {
  moveItem,
  type SortableLayout,
  type SortablePoint,
  type SortableRect,
  sortableOffsets,
} from '@hozo/behaviors'

/**
 * Whether `after` is the rows of `before` in another order. A row that came or
 * went is not a move, and what is around it has never slid for one.
 */
export function reordered(before: readonly string[], after: readonly string[]): boolean {
  if (before.length !== after.length) return false
  if (before.every((key, index) => key === after[index])) return false
  const known = new Set(before)
  return after.every((key) => known.has(key))
}

/**
 * How far each row of `before` goes to be in the order of `after`, by key, for
 * a platform that cannot ask before it has drawn them there. Worked out as the
 * single moves that lead there, since one move is what `sortableOffsets` knows.
 */
export function offsetsToOrder(
  rects: readonly SortableRect[],
  before: readonly string[],
  after: readonly string[],
  layout: SortableLayout,
): Map<string, SortablePoint> {
  let rows = before.map((key, index) => ({ key, rect: rects[index] as SortableRect }))
  after.forEach((key, to) => {
    const from = rows.findIndex((row) => row.key === key)
    if (from === to) return
    const offsets = sortableOffsets(
      rows.map((row) => row.rect),
      from,
      to,
      layout,
    )
    rows = moveItem(
      rows.map(({ key, rect }, index) => {
        const { x, y } = offsets[index] ?? { x: 0, y: 0 }
        return { key, rect: { ...rect, x: rect.x + x, y: rect.y + y } }
      }),
      from,
      to,
    )
  })
  const was = new Map(before.map((key, index) => [key, rects[index] as SortableRect]))
  return new Map(
    rows.map(({ key, rect }) => {
      const { x, y } = was.get(key) as SortableRect
      return [key, { x: rect.x - x, y: rect.y - y }]
    }),
  )
}
