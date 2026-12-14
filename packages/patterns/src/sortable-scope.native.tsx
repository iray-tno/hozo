// Lists that exchange rows, Native half (RFC 023 §9).
//
// As on the Web, the list a row was lifted in runs the drag, and a scope only
// introduces lists to each other. Two things differ:
//
// - Where the lists are has to be asked, and the answer may come later. All
//   of them are asked once, when a row is picked up: from then on only the
//   drag scrolls anything, so their places are known by adding that up.
// - There is no top layer. A row cannot be drawn outside the ScrollView it is
//   in, or above a view that comes later, so the scope keeps an empty view
//   over its lists and draws the lifted row there.

import {
  type SortableDrop,
  type SortableInsertion,
  type SortableLayout,
  type SortableMove,
  type SortablePoint,
  type SortableRect,
  sortableNearestList,
} from '@hozo/behaviors'
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'
import { View } from 'react-native'
import {
  type DragScroll,
  measureForDrag,
  type ScrollHost,
  type ViewHost,
} from './sortable-scroll.native.ts'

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

/** A row about to come in from another list. */
export interface Arrival {
  key: string
  index: number
  room: SortableInsertion
  /** Where it was drawn, from the list's corner; absent, it appears in place. */
  drawn?: SortablePoint
  /** Move the screen reader to it. */
  focus?: boolean
}

/** A list, as the others in its scope see it. */
export interface ScopedList {
  id: () => string
  label: () => string
  layout: () => SortableLayout
  /** A `SortableTarget`: a row is dropped on it, and it is told. */
  target?: (drop: SortableDrop) => void
  /** Takes no rows. */
  disabled: () => boolean
  host: () => ViewHost | null
  scroller: () => ScrollHost | null | undefined
  rects: () => SortableRect[]
  /** Where a first row would go, past the list's padding. */
  start: () => SortablePoint
  makeRoom: (room: SortableInsertion | undefined) => void
  expect: (arrival: Arrival) => void
}

export interface Scope {
  join: (list: ScopedList) => () => void
  /** A list has another name, or takes rows now when it did not. */
  changed: () => void
  /** In the order they were mounted; React Native does not tell the order on screen. */
  lists: readonly ScopedList[]
  move: (move: SortableMove) => void
  layer: RefObject<ViewHost | null>
  /** Draw this over every list, or nothing. */
  draw: (node: ReactNode) => void
}

export const SortableScopeContext = createContext<Scope | null>(null)

export function SortableScope({ children, onMove }: SortableScopeProps) {
  const live = useRef(onMove)
  live.current = onMove
  const layer = useRef<ViewHost>(null)
  const [lists, setLists] = useState<readonly ScopedList[]>([])
  const [drawn, draw] = useState<ReactNode>(null)
  const join = useCallback((list: ScopedList) => {
    setLists((current) => {
      if (current.some((other) => other.id() === list.id())) {
        console.warn(`[hozo] SortableScope: two lists or targets have the id "${list.id()}".`)
      }
      return [...current, list]
    })
    return () => setLists((current) => current.filter((other) => other !== list))
  }, [])
  const changed = useCallback(() => setLists((current) => [...current]), [])
  const move = useCallback((detail: SortableMove) => live.current?.(detail), [])
  const scope = useMemo(
    (): Scope => ({ join, changed, lists, move, layer, draw }),
    [join, changed, lists, move],
  )
  return (
    <>
      <SortableScopeContext.Provider value={scope}>{children}</SortableScopeContext.Provider>
      <View
        ref={layer}
        // Kept although it is empty, so that there is something to measure.
        collapsable={false}
        pointerEvents="none"
        // A second copy of a row that is already there.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1000,
          // Android draws by elevation first. With no background it casts no
          // shadow.
          elevation: 100,
        }}
      >
        {drawn}
      </View>
    </>
  )
}

/** A scroll view some of the lists are in, and how far the drag has scrolled it. */
interface Scrolled {
  axis: 'x' | 'y'
  from: number
  offset: number
}

/** Where a list was when the row was picked up, in window coordinates. */
export interface Spot {
  list: ScopedList
  box: SortableRect
  scroll?: { host: ScrollHost; measured: DragScroll; state: Scrolled }
}

/** What is known of where everything is; filled in as the answers come. */
export interface Survey {
  spots: Spot[]
  /** The corner of the scope's layer, and how the drag has scrolled it. */
  layer?: { corner: SortablePoint; within: Scrolled[] }
}

const against = ({ x, y }: SortablePoint, states: readonly Scrolled[]): SortablePoint => {
  const by = { x: 0, y: 0 }
  for (const { axis, from, offset } of states) by[axis] += offset - from
  return { x: x - by.x, y: y - by.y }
}

/** Where a list's corner is now. */
export const cornerOf = ({ box, scroll }: Spot): SortablePoint =>
  against(box, scroll ? [scroll.state] : [])

/** Where the layer's corner is now. */
export const layerCorner = ({ corner, within }: NonNullable<Survey['layer']>): SortablePoint =>
  against(corner, within)

/** The list under the finger, or the nearest one that takes rows. */
export function spotUnder(
  { spots }: Survey,
  self: ScopedList,
  finger: SortablePoint,
): Spot | undefined {
  const open = spots.filter(({ list }) => list === self || !list.disabled())
  return open[
    sortableNearestList(
      open.map((spot) => ({
        box: shownBox(spot),
        layout: spot.list.layout(),
        target: spot.list.target !== undefined,
      })),
      finger,
    )
  ]
}

/** The part of a list its scroll view shows, or the edge it is hidden behind. */
function shownBox(spot: Spot): SortableRect {
  const box = { ...spot.box, ...cornerOf(spot) }
  if (!spot.scroll) return box
  const { view } = spot.scroll.measured
  const { axis } = spot.scroll.state
  const size = axis === 'y' ? 'height' : 'width'
  const within = (value: number) => Math.min(Math.max(value, view.start), view.end)
  const end = within(box[axis] + box[size])
  const start = within(box[axis])
  return { ...box, [axis]: start, [size]: end - start }
}

/** Ask where the lists are. `changed` runs each time more is known. */
export function surveyLists(
  lists: readonly ScopedList[],
  layer: ViewHost | null | undefined,
  changed: () => void,
): Survey {
  const survey: Survey = { spots: [] }
  const found: (Spot | undefined)[] = lists.map(() => undefined)
  const scrollers = new Map<ScrollHost, Scrolled>()
  const within: Scrolled[] = []
  // A scope inside the ScrollView has its layer scrolled along with the lists.
  const addWithin = (scroller: ScrollHost, state: Scrolled) => {
    const content = scroller.getInnerViewRef()
    if (!layer || !content) return
    layer.measureLayout(
      content,
      () => {
        within.push(state)
        changed()
      },
      () => {},
    )
  }
  lists.forEach((list, at) => {
    const host = list.host()
    host?.measureInWindow((x, y, width, height) => {
      const spot: Spot = { list, box: { x, y, width, height } }
      found[at] = spot
      survey.spots = found.filter((entry) => entry !== undefined)
      const scroller = list.scroller()
      if (scroller) {
        const axis = list.layout() === 'horizontal' ? 'x' : 'y'
        measureForDrag(host, scroller, axis, (measured) => {
          const known = scrollers.get(scroller)
          const state = known ?? { axis, from: measured.offset, offset: measured.offset }
          spot.scroll = { host: scroller, measured, state }
          if (!known) {
            scrollers.set(scroller, state)
            addWithin(scroller, state)
          }
          changed()
        })
      }
      changed()
    })
  })
  layer?.measureInWindow((x, y) => {
    survey.layer = { corner: { x, y }, within }
    changed()
  })
  return survey
}
