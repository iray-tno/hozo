// Lists that exchange rows, Web half (RFC 023 §9).
//
// A scope only introduces lists to each other. The list a row was lifted in
// runs the drag, asks the others where they are, tells the one the row is
// over to make room, and reports the move here when it is dropped. It draws
// nothing: the lists can be anywhere below it.

import {
  type SortableDrop,
  type SortableIncoming,
  type SortableInsertion,
  type SortableLayout,
  type SortableMove,
  type SortablePoint,
  type SortableRect,
  sortableInsertion,
  sortableNearestList,
} from '@hozo/behaviors'
import { createContext, type ReactNode, useMemo, useRef } from 'react'
import { shownBox } from './sortable-scroll.ts'

export interface SortableScopeProps {
  children?: ReactNode
  /**
   * A row was dropped in another list. Take the item out of the list `from`
   * names and put it in the one `to` names, at `to.index`. A move inside one
   * list goes to that list's `onReorder` instead, so a scope with one list
   * and some targets needs none.
   */
  onMove?: (move: SortableMove) => void
}

/** A list, as the others in its scope see it. */
export interface ScopedList {
  id: string
  element: HTMLElement
  /** What it is called in announcements. */
  label: () => string
  layout: () => SortableLayout
  /** A `SortableTarget`: a row is dropped on it, and it is told. */
  target?: (drop: SortableDrop) => void
  /** Takes no rows. */
  disabled: () => boolean
  /** Its rows as laid out, from the list's content origin. */
  measure: () => SortableRect[]
  /** Make room for a row, or close it again. */
  makeRoom: (room: SortableInsertion | undefined) => void
  /** Read where its rows are drawn, with the one about to come in, to slide from. */
  expect: (key: string, from: SortableRect, focusVisible: boolean) => void
}

export interface Scope {
  join: (list: ScopedList) => () => void
  /** The lists that take rows, and `self`, in page order. */
  lists: (self: ScopedList) => ScopedList[]
  move: (move: SortableMove) => void
}

export const SortableScopeContext = createContext<Scope | null>(null)

export function SortableScope({ children, onMove }: SortableScopeProps) {
  const live = useRef(onMove)
  live.current = onMove
  const scope = useMemo((): Scope => {
    const joined = new Set<ScopedList>()
    return {
      join: (list) => {
        if ([...joined].some(({ id }) => id === list.id)) {
          console.warn(`[hozo] SortableScope: two lists or targets have the id "${list.id}".`)
        }
        joined.add(list)
        return () => joined.delete(list)
      },
      lists: (self) =>
        [...joined]
          .filter((list) => list === self || !list.disabled())
          .sort((a, b) =>
            a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
              ? -1
              : 1,
          ),
      move: (move) => live.current?.(move),
    }
  }, [])
  return <SortableScopeContext.Provider value={scope}>{children}</SortableScopeContext.Provider>
}

/** A lifted row that is over another list, and the place made for it there. */
export interface Away {
  list: ScopedList
  /** The other list's rows, as laid out without it. */
  rects: SortableRect[]
  incoming: SortableIncoming
  index: number
  room: SortableInsertion
}

/** Take a row of this size, from a list with this gap, to `list`. */
export function awayTo(
  list: ScopedList,
  row: SortableRect,
  gap: number,
  indexAt: (rects: SortableRect[], incoming: SortableIncoming) => number,
): Away {
  const rects = list.measure()
  const look = getComputedStyle(list.element)
  const sideways = list.layout() !== 'vertical' && look.direction === 'rtl'
  const incoming = {
    width: row.width,
    height: row.height,
    gap,
    start: {
      x: sideways
        ? list.element.clientWidth - Number.parseFloat(look.paddingRight) - row.width
        : Number.parseFloat(look.paddingLeft),
      y: Number.parseFloat(look.paddingTop),
    },
  }
  const index = indexAt(rects, incoming)
  return {
    list,
    rects,
    incoming,
    index,
    room: sortableInsertion(rects, index, incoming, list.layout()),
  }
}

/** The same list, another place in it. */
export const awayAt = (away: Away, index: number): Away => ({
  ...away,
  index,
  room: sortableInsertion(away.rects, index, away.incoming, away.list.layout()),
})

/** The other list's rows as they stand with the lifted one among them. */
export function awayRects({ rects, room, incoming, index }: Away): SortableRect[] {
  const shown = rects.map((rect, at) => {
    const offset = room.offsets[at] ?? { x: 0, y: 0 }
    return { ...rect, x: rect.x + offset.x, y: rect.y + offset.y }
  })
  shown.splice(index, 0, { ...room.place, width: incoming.width, height: incoming.height })
  return shown
}

/** The list a drag at `pointer` is over. */
export function listUnder(lists: readonly ScopedList[], pointer: SortablePoint) {
  return lists[
    sortableNearestList(
      lists.map(({ element, layout, target }) => ({
        box: shownBox(element),
        layout: layout(),
        target: target !== undefined,
      })),
      pointer,
    )
  ]
}
