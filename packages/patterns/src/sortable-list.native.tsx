// A list whose rows the user reorders, Native half (RFC 023).
//
// The same contract as the Web half: controlled, rows keyed, `onReorder`
// reports `{ key, from, to }` and the order the app renders next is the
// order. What differs is how a row is moved and how it is reached:
//
// - Rows are moved with one `Animated.ValueXY` each, on the native driver, set
//   imperatively from the drag rather than through React state, so a drag
//   does not re-render the list on every frame.
// - Boxes come from `onLayout`, which reports where a row is laid out and
//   ignores its transform, so a row still sliding is never measured
//   mid-slide.
// - A screen reader reaches a move through the handle's accessibility
//   actions ("Move up", "Move to top", ...), not a key: TalkBack and
//   VoiceOver list them in their actions menu, and a phone has no Space key.
//
// In a SortableScope the drag covers the scope's other lists as well; see
// sortable-scope.native.tsx for how they are found and where the row is drawn.

import {
  hozoTextChildren,
  moveItem,
  type SortableActive,
  type SortableInsertion,
  type SortableLayout,
  type SortablePoint,
  type SortableRect,
  type SortableReorder,
  sortableActions,
  sortableActionTarget,
  sortableAnnouncement,
  sortableDropIndex,
  sortableInsertIndex,
  sortableInsertion,
  sortableListAction,
  sortableListActionTarget,
  sortableListAnnouncement,
  sortableOffsets,
  sortableReorder,
  sortableTargetAnnouncement,
  useAnnounce,
  useHozoMessage,
} from '@hozo/behaviors'
import { moveAccessibilityFocus, useDrag1D, useFocusedArrows } from '@hozo/behaviors/native'
import { useHozoEnvironment } from '@hozo/engine/generated/environment'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  type AccessibilityActionEvent,
  Animated,
  Easing,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
import { offsetsToOrder, reordered } from './sortable-order.ts'
import { type RowContext, SortableRowContext } from './sortable-row-context.native.ts'
import {
  type Arrival,
  cornerOf,
  layerCorner,
  type ScopedList,
  SortableScopeContext,
  type Spot,
  type Survey,
  spotUnder,
  surveyLists,
} from './sortable-scope.native.tsx'
import { type ScrollHost, scrollOffsetForDrag, type ViewHost } from './sortable-scroll.native.ts'
import { WindowedSortableList } from './sortable-window.native.tsx'

export interface SortableListRenderInfo<T> {
  item: T
  index: number
  /** This row is following a finger. */
  dragging: boolean
}

export interface SortableListProps<T> {
  /** Names the list to its `SortableScope`, which needs it; unused outside one. */
  id?: string
  items: readonly T[]
  keyExtractor: (item: T, index: number) => string
  /** Names a row in what is announced: "{label} moved to position 3 of 7". */
  itemLabel: (item: T) => string
  renderItem: (info: SortableListRenderInfo<T>) => ReactNode
  /**
   * What follows the pointer during a drag, in place of the row: a chip, say.
   * The row then stays in the list, in the place it would land, and is still
   * told it is `dragging`. A move by key moves the row itself.
   */
  renderPreview?: (info: { item: T; index: number }) => ReactNode
  /** Not called for a drop back where the row started. */
  onReorder: (reorder: SortableReorder) => void
  accessibilityLabel?: string
  /**
   * The order is what the list says: a list of steps, or of places searched in
   * turn. The Web renders `<ol>`, as `List` does; React Native has one list
   * role, so nothing changes there.
   */
  ordered?: boolean
  /**
   * How `className` or `style` lays the rows out: one under another, which is
   * the default, side by side, or in lines that wrap. It decides where a
   * dragged row lands and which way the list scrolls; it does not lay
   * anything out itself.
   */
  layout?: SortableLayout
  /** No row can be picked up. */
  disabled?: boolean
  /** This row cannot be picked up; others still move past it. */
  isDisabled?: (item: T) => boolean
  /**
   * Fixed row height in px, enabling windowed rendering for long vertical lists
   * (outside `SortableScope`). Renders its own internal `ScrollView` and keeps
   * only the visible rows plus `overscan` and any lifted row mounted.
   */
  rowHeight?: number
  /** Extra rows mounted above and below the viewport when `rowHeight` is set. Defaults to 5. */
  overscan?: number
  /**
   * The ScrollView the list is in, so that dragging a row near its edge
   * scrolls it. Without it the list does not scroll: React Native has no way
   * to find what a view scrolls in.
   */
  scrollRef?: RefObject<ScrollHost | null>
  /** Tailwind classes, resolved through the project's candidate map (#886). */
  className?: string
  style?: StyleProp<ViewStyle>
  itemClassName?: string
  itemStyle?: StyleProp<ViewStyle>
}

export interface SortableHandleProps {
  children?: ReactNode
  accessibilityLabel?: string
  className?: string
  style?: StyleProp<ViewStyle>
}

/** How long a row takes to slide into place, in ms; the Web half's too. */
const SLIDE = 150
/** CSS `ease`, which is what the Web half slides with. */
const EASE = Easing.bezier(0.25, 0.1, 0.25, 1)

const HOME: SortablePoint = { x: 0, y: 0 }
const NO_BOX: SortableRect = { x: 0, y: 0, width: 0, height: 0 }

interface Lift extends SortableActive {
  /** The keys in the order they had when the row was picked up. */
  keys: string[]
  /** Their laid-out boxes then, in that order. */
  rects: SortableRect[]
  /** The other list it is over, if it is. */
  away?: { list: ScopedList; index: number; room: SortableInsertion }
}

/** A drop the app has been told about, waiting for the order it renders next. */
interface Pending {
  order: string[]
  /** How far from its new place each row was drawn when it was dropped, by key. */
  starts: Map<string, SortablePoint>
  /** The row to move the screen reader to. */
  focus?: string | (() => void)
}

/** A drag whose surroundings are being, or have been, measured. */
interface Drag extends Survey {
  /** Where the finger went down, in window coordinates. */
  finger?: SortablePoint
  /** The lifted row's place in the scope's layer, once it is drawn there. */
  copy?: Animated.ValueXY
  frame?: number
}

const add = (a: SortablePoint, b: SortablePoint) => ({ x: a.x + b.x, y: a.y + b.y })
const minus = (a: SortablePoint, b: SortablePoint) => ({ x: a.x - b.x, y: a.y - b.y })

/** A copy of a row is only looked at. */
const COPY = {
  begin: () => false,
  drag: () => {},
  end: () => {},
  cancel: () => {},
  act: () => {},
  handleRef: () => {},
  others: [],
}

const numberOf = (...values: unknown[]) =>
  values.find((value): value is number => typeof value === 'number') ?? 0

const sameOrder = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, index) => key === b[index])

/** A lifted row as another list sees it. */
const incomingFrom = ({ rects, from }: Lift, to: ScopedList, layout: SortableLayout) => {
  const { width, height } = rects[from] ?? NO_BOX
  const [first = NO_BOX, second] = rects
  const gap = !second
    ? 0
    : layout === 'vertical'
      ? second.y - first.y - first.height
      : Math.max(0, Math.abs(second.x - first.x) - first.width)
  return { width, height, gap, start: to.start() }
}

export function SortableList<T>(props: SortableListProps<T>) {
  const scope = useContext(SortableScopeContext)
  if (
    props.rowHeight !== undefined &&
    props.rowHeight > 0 &&
    (props.layout ?? 'vertical') === 'vertical' &&
    scope === null
  ) {
    return <WindowedSortableList {...props} rowHeight={props.rowHeight} />
  }
  return <FullSortableList {...props} />
}

function FullSortableList<T>({
  id,
  items,
  keyExtractor,
  itemLabel,
  renderItem,
  renderPreview,
  onReorder,
  accessibilityLabel,
  layout = 'vertical',
  disabled = false,
  isDisabled,
  scrollRef,
  className,
  style,
  itemClassName,
  itemStyle,
}: SortableListProps<T>) {
  const message = useHozoMessage()
  const announce = useAnnounce()
  const reduceMotion = useHozoEnvironment('motion-reduce')
  const scope = useContext(SortableScopeContext)
  if (scope && id === undefined) {
    throw new Error('A SortableList in a SortableScope needs an id')
  }
  const keys = items.map(keyExtractor)
  const boxes = useRef(new Map<string, SortableRect>())
  const shifts = useRef(new Map<string, Animated.ValueXY>())
  // Where each row's shift is headed, since a native-driven value cannot be
  // read back synchronously.
  const targets = useRef(new Map<string, SortablePoint>())
  const lift = useRef<Lift>(undefined)
  const pending = useRef<Pending>(undefined)
  /** The order last rendered. */
  const shown = useRef(keys)
  const list = useRef<ViewHost>(null)
  /** How far the finger has moved since the row was picked up. */
  const moved = useRef(HOME)
  const dragging = useRef<Drag>(undefined)
  const handles = useRef(new Map<string, ViewHost>())
  const [active, setActive] = useState<string>()
  /** Something else shows the lifted row: its copy, or room in another list. */
  const [hidden, setHidden] = useState(false)
  /** The preview, in a list that is in no scope to draw it. */
  const [drawn, setDrawn] = useState<ReactNode>(null)
  // Renders again after a drop the app did nothing with.
  const [, settle] = useState({})

  const rootLook = [className ? hozoClasses(className) : undefined, hozoAuthoredStyle(style)]
  const rowLook = [
    itemClassName ? hozoClasses(itemClassName) : undefined,
    hozoAuthoredStyle(itemStyle),
  ]
  const label = accessibilityLabel ?? id ?? ''
  const props = {
    id,
    items,
    keys,
    renderItem,
    renderPreview,
    onReorder,
    itemLabel,
    reduceMotion,
    layout,
    disabled,
    label,
    scope,
    rootLook,
    rowLook,
  }
  const live = useRef(props)
  live.current = props

  const shiftOf = useCallback((key: string) => {
    let value = shifts.current.get(key)
    if (!value) {
      value = new Animated.ValueXY(HOME)
      shifts.current.set(key, value)
    }
    return value
  }, [])

  /** Send a row to `to`; `from`, if given, is where it starts. */
  const slide = useCallback(
    (key: string, to: SortablePoint, from?: SortablePoint) => {
      const value = shiftOf(key)
      targets.current.set(key, to)
      value.stopAnimation()
      if (from !== undefined) value.setValue(from)
      if (live.current.reduceMotion || (from?.x === to.x && from.y === to.y)) {
        value.setValue(to)
        return
      }
      Animated.timing(value, {
        toValue: to,
        duration: SLIDE,
        easing: EASE,
        useNativeDriver: true,
      }).start()
    },
    [shiftOf],
  )

  /** Follow a finger: no easing, no lag. */
  const follow = useCallback(
    (key: string, to: SortablePoint) => {
      const value = shiftOf(key)
      targets.current.set(key, to)
      value.stopAnimation()
      value.setValue(to)
    },
    [shiftOf],
  )

  const say = useCallback(
    (event: Parameters<typeof sortableAnnouncement>[0], key: string, index: number) => {
      const { items, keys, itemLabel } = live.current
      const item = items[keys.indexOf(key)]
      if (item === undefined) return
      const { key: id, params } = sortableAnnouncement(event, itemLabel(item), index, keys.length)
      announce(message(id, params))
    },
    [announce, message],
  )

  const rectsOf = useCallback(
    (keys: readonly string[]) => keys.map((row) => boxes.current.get(row) ?? NO_BOX),
    [],
  )

  const measure = useCallback(
    (key: string, from: number, via: SortableActive['via']): Lift => {
      const keys = [...live.current.keys]
      return { key, from, to: from, via, keys, rects: rectsOf(keys) }
    },
    [rectsOf],
  )

  /**
   * Be ready for the order a drop leads to. `offsets` says where each row's
   * new place is from where it is laid out now, so what is left of its shift
   * is how far it is drawn from there.
   */
  const expectOrder = useCallback(
    (order: string[], rows: readonly string[], offsets: readonly SortablePoint[]) => {
      const starts = new Map<string, SortablePoint>()
      rows.forEach((key, index) => {
        starts.set(key, minus(targets.current.get(key) ?? HOME, offsets[index] ?? HOME))
      })
      pending.current = { order, starts }
      settle({})
      return pending.current
    },
    [],
  )

  // This list, as the others in its scope see it.
  const self = useMemo((): ScopedList => {
    const now = () => live.current
    return {
      id: () => now().id ?? '',
      label: () => now().label,
      layout: () => now().layout,
      disabled: () => now().disabled,
      host: () => list.current,
      scroller: () => scrollRef?.current,
      rects: () => rectsOf(now().keys),
      start: () => {
        const look = StyleSheet.flatten(now().rootLook) as Record<string, unknown>
        return {
          x: numberOf(look.paddingLeft, look.paddingHorizontal, look.padding),
          y: numberOf(look.paddingTop, look.paddingVertical, look.padding),
        }
      },
      makeRoom: (room) => {
        now().keys.forEach((key, index) => {
          slide(key, room?.offsets[index] ?? HOME)
        })
      },
      expect: ({ key, index, room, drawn, focus }: Arrival) => {
        const { keys } = now()
        const drop = expectOrder(
          [...keys.slice(0, index), key, ...keys.slice(index)],
          keys,
          room.offsets,
        )
        const start = drawn ? minus(drawn, room.place) : HOME
        drop.starts.set(key, start)
        if (focus) drop.focus = key
        // Set before it is mounted, so that its first frame is already there.
        shiftOf(key).setValue(start)
      },
    }
  }, [expectOrder, rectsOf, scrollRef, shiftOf, slide])
  const join = scope?.join
  const changed = scope?.changed
  useEffect(() => join?.(self), [join, self])
  // biome-ignore lint/correctness/useExhaustiveDependencies: what the other lists' actions say
  useEffect(() => changed?.(), [changed, label, disabled])

  /** Put a lifted row's copy in the scope's layer, as soon as it can be placed. */
  const drawCopy = useCallback((current: Lift, drag: Drag, at: SortablePoint, own: Spot) => {
    const { scope, layout, items, keys, renderItem, renderPreview, rowLook } = live.current
    const under = scope ? drag.layer && layerCorner(drag.layer) : cornerOf(own)
    if (!under || !drag.finger) return
    const corner = minus(at, under)
    if (drag.copy) {
      drag.copy.setValue(corner)
      return
    }
    const item = items[current.from]
    const rect = current.rects[current.from]
    if (item === undefined || !rect) return
    drag.copy = new Animated.ValueXY(corner)
    const row: RowContext = {
      ...COPY,
      index: current.from,
      count: keys.length,
      layout,
      bothWays: true,
      lifted: true,
      disabled: false,
    }
    const place = add(own.box, rect)
    // As far into the preview as into the row, so that a small one is under
    // the finger wherever the handle is.
    const grip = (axis: 'x' | 'y') =>
      (((drag.finger as SortablePoint)[axis] - place[axis]) /
        (axis === 'x' ? rect.width : rect.height)) *
      100
    const draw = scope?.draw ?? setDrawn
    draw(
      <Animated.View
        style={[
          renderPreview ? undefined : rowLook,
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: rect.width,
            height: rect.height,
            marginLeft: 0,
            marginStart: 0,
            marginTop: 0,
            transform: drag.copy.getTranslateTransform(),
          },
        ]}
      >
        <SortableRowContext.Provider value={row}>
          {renderPreview ? (
            <View
              style={{
                position: 'absolute',
                left: `${grip('x')}%`,
                top: `${grip('y')}%`,
                transform: [{ translateX: `-${grip('x')}%` }, { translateY: `-${grip('y')}%` }],
              }}
            >
              {hozoTextChildren(renderPreview({ item, index: current.from }))}
            </View>
          ) : (
            renderItem({ item, index: current.from, dragging: true })
          )}
        </SortableRowContext.Provider>
      </Animated.View>,
    )
    setHidden(renderPreview === undefined)
  }, [])

  /** Slide the rows to where `to` puts them; the lifted one too, if it has a preview. */
  const closeUp = useCallback(
    ({ key, keys, rects, from }: Lift, to: number) => {
      const offsets = sortableOffsets(rects, from, to, live.current.layout)
      keys.forEach((other, at) => {
        if (other !== key || (live.current.renderPreview && dragging.current?.copy))
          slide(other, offsets[at] ?? HOME)
      })
    },
    [slide],
  )

  /** Follow the finger to another list; false while it is over this one. */
  const placeAway = useCallback(
    (current: Lift, drag: Drag, at: SortablePoint, own: Spot) => {
      const over = drag.finger && spotUnder(drag, self, add(drag.finger, moved.current))
      const row = current.rects[current.from]
      if (!over || over === own || !row) return false
      const corner = cornerOf(over)
      const rects = over.list.rects()
      const incoming = incomingFrom(current, over.list, live.current.layout)
      const centre = {
        x: at.x + row.width / 2 - corner.x,
        y: at.y + row.height / 2 - corner.y,
      }
      const index = sortableInsertIndex(rects, centre, incoming, over.list.layout())
      const before = current.away
      if (before?.list === over.list && before.index === index) return true
      if (before && before.list !== over.list) before.list.makeRoom(undefined)
      const room = sortableInsertion(rects, index, incoming, over.list.layout())
      over.list.makeRoom(room)
      if (!before) {
        closeUp(current, current.keys.length - 1)
        setHidden(true)
      }
      current.away = { list: over.list, index, room }
      return true
    },
    [closeUp, self],
  )

  /** Put the row where the finger is over the lists, scrolled or not. */
  const place = useCallback(() => {
    const current = lift.current
    const drag = dragging.current
    if (!current) return
    const { layout, scope } = live.current
    const own = drag?.spots.find((spot) => spot.list === self)
    const scrolled = own ? minus(own.box, cornerOf(own)) : HOME
    // A line has one way to go: a hand that strays across it moves nothing,
    // unless there is another list to stray to.
    const delta = {
      x: !scope && layout === 'vertical' ? 0 : moved.current.x + scrolled.x,
      y: !scope && layout === 'horizontal' ? 0 : moved.current.y + scrolled.y,
    }
    const preview = live.current.renderPreview !== undefined
    if (!preview || !drag?.copy) follow(current.key, delta)
    if ((scope || preview) && drag && own) {
      const at = add(add(own.box, current.rects[current.from] ?? HOME), moved.current)
      const before = drag.copy
      drawCopy(current, drag, at, own)
      // The row has followed the finger until now; back to its place.
      if (preview && drag.copy && !before) closeUp(current, current.to)
      if (scope && placeAway(current, drag, at, own)) return
    }
    const to = sortableDropIndex(current.rects, current.from, delta, layout)
    const back = current.away
    if (to === current.to && !back) return
    back?.list.makeRoom(undefined)
    current.away = undefined
    if (back && preview) setHidden(false)
    current.to = to
    closeUp(current, to)
  }, [closeUp, drawCopy, follow, placeAway, self])

  const release = useCallback(() => {
    const drag = dragging.current
    dragging.current = undefined
    if (drag?.frame !== undefined) cancelAnimationFrame(drag.frame)
    if (drag?.copy) {
      live.current.scope?.draw(null)
      setDrawn(null)
      setHidden(false)
    }
  }, [])
  useEffect(() => release, [release])

  const grab = useCallback(
    (handle: ViewHost | null, at: SortablePoint) => {
      const { scope, renderPreview } = live.current
      if (!handle || (!scope && !renderPreview && !scrollRef?.current)) return
      const drag: Drag = { spots: [] }
      dragging.current = drag
      // The row may have been let go, or another lifted, while measuring.
      const known = () => {
        if (dragging.current === drag) place()
      }
      // A touch is reported from the root view's corner and the lists are
      // measured from the window's. The handle, measured both ways, says how
      // far apart the two are.
      handle.measure((_x, _y, _width, _height, pageX, pageY) => {
        handle.measureInWindow((x, y) => {
          drag.finger = { x: x + at.x - pageX, y: y + at.y - pageY }
          known()
        })
      })
      const survey = surveyLists(scope?.lists ?? [self], scope?.layer.current, () => {
        // Runs while `surveyLists` does, where measuring answers at once.
        queueMicrotask(() => {
          Object.assign(drag, survey)
          known()
        })
      })
      let last = performance.now()
      const tick = (now: number) => {
        if (dragging.current !== drag) return
        // A frame that was late does not jump.
        const elapsed = Math.min(Math.max(now - last, 0), 50)
        last = now
        const over = lift.current?.away?.list ?? self
        const scroll = drag.spots.find((spot) => spot.list === over)?.scroll
        if (scroll && drag.finger) {
          const { host, measured, state } = scroll
          const distance = moved.current[state.axis]
          const offset = scrollOffsetForDrag(
            { ...measured, offset: state.offset },
            drag.finger[state.axis] + distance,
            distance,
            elapsed,
          )
          if (offset !== state.offset) {
            state.offset = offset
            host.scrollTo({ [state.axis]: offset, animated: false })
            place()
          }
        }
        drag.frame = requestAnimationFrame(tick)
      }
      drag.frame = requestAnimationFrame(tick)
    },
    [place, scrollRef, self],
  )

  const home = useCallback(() => {
    for (const key of live.current.keys) slide(key, HOME)
  }, [slide])

  /** Tell the app; the rows settle once it renders the order it chose. */
  const commit = useCallback(
    (current: Lift, focus?: string | (() => void)): SortableReorder | undefined => {
      lift.current = undefined
      setActive(undefined)
      const reorder = sortableReorder(current)
      if (!reorder) {
        home()
        return undefined
      }
      const { keys, rects, from, to } = current
      const drop = expectOrder(
        moveItem(keys, from, to),
        keys,
        sortableOffsets(rects, from, to, live.current.layout),
      )
      drop.focus = focus
      live.current.onReorder(reorder)
      return reorder
    },
    [expectOrder, home],
  )

  /** Drop in another list, which takes the row as it is drawn now. */
  const commitAway = useCallback(
    (current: Lift, arrival: Omit<Arrival, 'key'> & { list: ScopedList }) => {
      const { key, keys, rects, from, via } = current
      const { list: target, ...rest } = arrival
      const { scope, items, itemLabel, layout, label, id } = live.current
      const item = items[from]
      lift.current = undefined
      setActive(undefined)
      if (!scope || item === undefined) return
      const said = target.target
        ? sortableTargetAnnouncement('dropped', itemLabel(item), target.label())
        : sortableListAnnouncement(
            via === 'pointer' ? 'dropped' : 'moved',
            itemLabel(item),
            { from: label, to: target.label() },
            rest.index,
            target.rects().length + 1,
          )
      const last = keys.length - 1
      const left = keys.filter((other) => other !== key)
      const drop = expectOrder(left, keys, sortableOffsets(rects, from, last, layout))
      target.expect({ key, ...rest })
      const origin = { list: id ?? '', index: from }
      if (target.target) {
        target.makeRoom(undefined)
        // It is gone: the screen reader goes to the row now in its place.
        if (rest.focus) drop.focus = left[Math.min(from, left.length - 1)]
        target.target({ key, from: origin })
      } else {
        scope.move({ key, from: origin, to: { list: target.id(), index: rest.index } })
      }
      announce(message(said.key, said.params))
    },
    [announce, expectOrder, message],
  )

  // After a drop: if the app took the new order, every row is now laid out
  // where the move puts it, so each starts where it was drawn and slides to
  // zero. If it refused, the rows are where they were and slide home. An order
  // the app changed itself starts the rows the same way, from boxes that
  // `onLayout` has yet to report as moved.
  useLayoutEffect(() => {
    const drop = pending.current
    pending.current = undefined
    const before = shown.current
    shown.current = keys
    const arrived = drop !== undefined && sameOrder(keys, drop.order)
    if (arrived) for (const key of keys) slide(key, HOME, drop.starts.get(key))
    else if (
      !lift.current &&
      reordered(before, keys) &&
      before.every((key) => boxes.current.has(key))
    ) {
      const offsets = offsetsToOrder(rectsOf(before), before, keys, layout)
      for (const [key, offset] of offsets) {
        slide(key, HOME, minus(targets.current.get(key) ?? HOME, offset))
      }
    } else if (drop) home()
    if (!drop) return
    // Rows that are gone, or that never came, leave nothing behind: one that
    // comes back later starts afresh.
    for (const key of shifts.current.keys()) {
      if (keys.includes(key)) continue
      shifts.current.delete(key)
      targets.current.delete(key)
      boxes.current.delete(key)
    }
    if (!arrived || drop.focus === undefined) return
    if (typeof drop.focus === 'function') {
      requestAnimationFrame(drop.focus)
      return
    }
    const handle = handles.current.get(drop.focus)
    if (handle) requestAnimationFrame(() => moveAccessibilityFocus(handle))
  })

  const others =
    scope?.lists
      .filter((other) => other !== self && !other.disabled())
      .map((other) => ({
        id: other.id(),
        label: other.label(),
        target: other.target !== undefined,
      })) ?? []

  return (
    <View
      ref={list}
      accessibilityRole="list"
      accessibilityLabel={accessibilityLabel}
      style={rootLook}
    >
      {items.map((item, index) => {
        const key = keys[index] as string
        const isActive = active === key
        const row: RowContext = {
          index,
          count: keys.length,
          layout,
          bothWays: scope !== null || renderPreview !== undefined || layout !== 'vertical',
          others,
          handleRef: (handle) => {
            if (handle) handles.current.set(key, handle)
            else handles.current.delete(key)
          },
          lifted: isActive,
          disabled: disabled || isDisabled?.(item) === true,
          begin: (handle, at) => {
            if (lift.current) return false
            moved.current = HOME
            lift.current = measure(key, index, 'pointer')
            setActive(key)
            grab(handle, at)
            return true
          },
          drag: (delta) => {
            if (lift.current?.key !== key) return
            moved.current = delta
            place()
          },
          end: () => {
            const current = lift.current
            if (current?.key !== key) return
            const { away } = current
            const drag = dragging.current
            const over = away && drag?.spots.find((spot) => spot.list === away.list)
            const own = drag?.spots.find((spot) => spot.list === self)
            release()
            if (away && over && own) {
              const at = add(add(own.box, current.rects[current.from] ?? HOME), moved.current)
              commitAway(current, { ...away, drawn: minus(at, cornerOf(over)) })
            } else if (commit(current)) say('dropped', key, current.to)
          },
          cancel: () => {
            const current = lift.current
            if (current?.key !== key) return
            current.away?.list.makeRoom(undefined)
            release()
            lift.current = undefined
            setActive(undefined)
            home()
          },
          act: (name, restore) => {
            if (lift.current) return
            const target = sortableListActionTarget(name)
            if (target !== undefined) {
              const over = scope?.lists.find((other) => other.id() === target)
              if (!over) return
              const current = measure(key, index, 'keyboard')
              const rects = over.rects()
              const at = Math.min(index, rects.length)
              const incoming = incomingFrom(current, over, layout)
              const room = sortableInsertion(rects, at, incoming, over.layout())
              commitAway(current, { list: over, index: at, room, focus: true })
              return
            }
            const count = live.current.keys.length
            const to = sortableActionTarget(name, index, count)
            if (to === index) return
            const current = measure(key, index, 'keyboard')
            current.to = to
            // Reordering can take the row's view out and put it back, and a
            // screen reader on it then goes elsewhere: Android's, on a move up.
            commit(current, restore ?? key)
            say('moved', key, to)
          },
        }
        return (
          <Animated.View
            key={key}
            onLayout={(event) => {
              const { x, y, width, height } = event.nativeEvent.layout
              boxes.current.set(key, { x, y, width, height })
            }}
            style={[
              rowLook,
              {
                zIndex: isActive ? 1 : 0,
                // This keeps the finger all the same.
                opacity: isActive && hidden ? 0 : undefined,
                transform: shiftOf(key).getTranslateTransform(),
              },
            ]}
          >
            <SortableRowContext.Provider value={row}>
              {renderItem({ item, index, dragging: isActive })}
            </SortableRowContext.Provider>
          </Animated.View>
        )
      })}
      {drawn ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', top: 0, left: 0, zIndex: 2, elevation: 100 }}
        >
          {drawn}
        </View>
      ) : null}
    </View>
  )
}

/** What the user grabs to move its row; it finds the row through context. */
export function SortableHandle({
  children,
  accessibilityLabel,
  className,
  style,
}: SortableHandleProps) {
  const row = useContext(SortableRowContext)
  if (!row) throw new Error('SortableHandle must be rendered inside a SortableList row')
  const message = useHozoMessage()
  const host = useRef<ViewHost>(null)
  useFocusedArrows(host, true, row.disabled || row.layout !== 'vertical', (up, restore) =>
    row.act(up ? 'moveUp' : 'moveDown', restore),
  )
  const drag = useDrag1D({
    // One axis and what crosses it, for every layout: `axis: 'x'` would
    // count from the right in right-to-left text, and rows have rectangles.
    axis: 'y',
    reportCross: row.bothWays,
    disabled: row.disabled,
    canStart: (at) => row.begin(host.current, at),
    onMove: (y, { cross: x = 0 }) => row.drag({ x, y }),
    onEnd: row.end,
    onCancel: row.cancel,
  })
  const actions = row.disabled
    ? []
    : [
        ...sortableActions(row.index, row.count, row.layout).map(({ name, label }) => ({
          name,
          label: message(label),
        })),
        ...row.others.map((list) => {
          const { name, label } = sortableListAction(list.id, list.target)
          return { name, label: message(label, { list: list.label, target: list.label }) }
        }),
      ]
  return (
    <View
      ref={(node) => {
        host.current = node
        row.handleRef(node)
      }}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: row.disabled, selected: row.lifted }}
      accessibilityActions={actions}
      onAccessibilityAction={(event: AccessibilityActionEvent) =>
        row.act(event.nativeEvent.actionName)
      }
      style={[className ? hozoClasses(className) : undefined, hozoAuthoredStyle(style)]}
      {...drag.handlers}
    >
      {hozoTextChildren(children)}
    </View>
  )
}
