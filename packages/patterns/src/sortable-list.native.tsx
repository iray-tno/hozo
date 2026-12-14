// A list whose rows the user reorders, Native half (RFC 023).
//
// The same contract as the Web half: controlled, rows keyed, `onReorder`
// reports `{ key, from, to }` and the order the app renders next is the
// order. What differs is how a row is moved and how it is reached:
//
// - Rows are moved with one `Animated.Value` each, on the native driver, set
//   imperatively from the drag rather than through React state, so a drag
//   does not re-render the list on every frame.
// - Boxes come from `onLayout`, which reports where a row is laid out and
//   ignores its transform, so a row still sliding is never measured
//   mid-slide.
// - A screen reader reaches a move through the handle's accessibility
//   actions ("Move up", "Move to top", ...), not a key: TalkBack and
//   VoiceOver list them in their actions menu, and a phone has no Space key.

import {
  hozoTextChildren,
  moveItem,
  type SortableActive,
  type SortableRect,
  type SortableReorder,
  sortableActions,
  sortableActionTarget,
  sortableAnnouncement,
  sortableDropIndex,
  sortableOffsets,
  sortableReorder,
  useAnnounce,
  useHozoMessage,
} from '@hozo/behaviors'
import { useDrag1D } from '@hozo/behaviors/native'
import { useHozoEnvironment } from '@hozo/engine/generated/environment'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  type AccessibilityActionEvent,
  Animated,
  Easing,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native'
import {
  type DragScroll,
  measureForDrag,
  type ScrollHost,
  scrollOffsetForDrag,
  type ViewHost,
} from './sortable-scroll.native.ts'

export interface SortableListRenderInfo<T> {
  item: T
  index: number
  /** This row is following a finger. */
  dragging: boolean
}

export interface SortableListProps<T> {
  items: readonly T[]
  keyExtractor: (item: T, index: number) => string
  /** Names a row in what is announced: "{label} moved to position 3 of 7". */
  itemLabel: (item: T) => string
  renderItem: (info: SortableListRenderInfo<T>) => ReactNode
  /** Not called for a drop back where the row started. */
  onReorder: (reorder: SortableReorder) => void
  accessibilityLabel?: string
  /** No row can be picked up. */
  disabled?: boolean
  /** This row cannot be picked up; others still move past it. */
  isDisabled?: (item: T) => boolean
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

interface RowContext {
  index: number
  count: number
  lifted: boolean
  disabled: boolean
  begin: (handle: ViewHost | null) => boolean
  drag: (delta: number) => void
  end: () => void
  cancel: () => void
  act: (name: string) => void
}

const SortableRowContext = createContext<RowContext | null>(null)

/** How long a row takes to slide into place, in ms; the Web half's too. */
const SLIDE = 150
/** CSS `ease`, which is what the Web half slides with. */
const EASE = Easing.bezier(0.25, 0.1, 0.25, 1)

const NO_BOX: SortableRect = { x: 0, y: 0, width: 0, height: 0 }

interface Lift extends SortableActive {
  /** The keys in the order they had when the row was picked up. */
  keys: string[]
  /** Their laid-out boxes then, in that order. */
  rects: SortableRect[]
}

/** A drop the app has been told about, waiting for the order it renders next. */
interface Pending {
  order: string[]
  lift: Lift
  /** Where each row was drawn when it was dropped, by key. */
  drawn: Map<string, number>
}

/** A drag in a scroll view, from when it has been measured. */
interface Scrolling extends DragScroll {
  /** The offset when the row was picked up. */
  from: number
  /** Where the finger went down, in window coordinates. */
  finger: number
  frame: number
}

const sameOrder = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, index) => key === b[index])

export function SortableList<T>({
  items,
  keyExtractor,
  itemLabel,
  renderItem,
  onReorder,
  accessibilityLabel,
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
  const keys = items.map(keyExtractor)
  const boxes = useRef(new Map<string, SortableRect>())
  const shifts = useRef(new Map<string, Animated.Value>())
  // Where each row's shift is headed, since a native-driven value cannot be
  // read back synchronously.
  const targets = useRef(new Map<string, number>())
  const lift = useRef<Lift>(undefined)
  const pending = useRef<Pending>(undefined)
  const list = useRef<ViewHost>(null)
  /** How far the finger has moved since the row was picked up. */
  const moved = useRef(0)
  const scrolling = useRef<Scrolling>(undefined)
  const [active, setActive] = useState<string>()

  const live = useRef({ items, keys, onReorder, itemLabel, reduceMotion })
  live.current = { items, keys, onReorder, itemLabel, reduceMotion }

  const shiftOf = useCallback((key: string) => {
    let value = shifts.current.get(key)
    if (!value) {
      value = new Animated.Value(0)
      shifts.current.set(key, value)
    }
    return value
  }, [])

  /** Send a row to `to`; `from`, if given, is where it starts. */
  const slide = useCallback(
    (key: string, to: number, from?: number) => {
      const value = shiftOf(key)
      targets.current.set(key, to)
      value.stopAnimation()
      if (from !== undefined) value.setValue(from)
      if (live.current.reduceMotion || from === to) {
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
    (key: string, to: number) => {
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

  const measure = useCallback((key: string, from: number, via: SortableActive['via']): Lift => {
    const keys = [...live.current.keys]
    return {
      key,
      from,
      to: from,
      via,
      keys,
      rects: keys.map((row) => boxes.current.get(row) ?? NO_BOX),
    }
  }, [])

  /** Put the row where the finger is over the list, scrolled or not. */
  const place = useCallback(() => {
    const current = lift.current
    if (!current) return
    const scroll = scrolling.current
    const delta = moved.current + (scroll ? scroll.offset - scroll.from : 0)
    follow(current.key, delta)
    const to = sortableDropIndex(current.rects, current.from, { x: 0, y: delta })
    if (to === current.to) return
    current.to = to
    const offsets = sortableOffsets(current.rects, current.from, to)
    current.keys.forEach((other, at) => {
      if (other !== current.key) slide(other, offsets[at]?.y ?? 0)
    })
  }, [follow, slide])

  const release = useCallback(() => {
    if (scrolling.current) cancelAnimationFrame(scrolling.current.frame)
    scrolling.current = undefined
  }, [])
  useEffect(() => release, [release])

  const grab = useCallback(
    (current: Lift, handle: ViewHost | null) => {
      const scroller = scrollRef?.current
      if (!list.current || !handle || !scroller) return
      handle.measureInWindow((_x, y, _width, height) => {
        if (!list.current) return
        measureForDrag(list.current, scroller, (measured) => {
          // The row may have been let go, or another lifted, while measuring.
          if (lift.current !== current) return
          let last = performance.now()
          const tick = (now: number) => {
            const scroll = scrolling.current
            if (!scroll) return
            // A frame that was late does not jump.
            const elapsed = Math.min(Math.max(now - last, 0), 50)
            last = now
            const finger = scroll.finger + moved.current
            const offset = scrollOffsetForDrag(scroll, finger, moved.current, elapsed)
            if (offset !== scroll.offset) {
              scroll.offset = offset
              scroller.scrollTo({ y: offset, animated: false })
              place()
            }
            scroll.frame = requestAnimationFrame(tick)
          }
          scrolling.current = {
            ...measured,
            from: measured.offset,
            finger: y + height / 2,
            frame: requestAnimationFrame(tick),
          }
        })
      })
    },
    [place, scrollRef],
  )

  const home = useCallback(() => {
    for (const key of live.current.keys) slide(key, 0)
  }, [slide])

  /** Tell the app; the rows settle once it renders the order it chose. */
  const commit = useCallback(
    (current: Lift): SortableReorder | undefined => {
      lift.current = undefined
      setActive(undefined)
      const reorder = sortableReorder(current)
      if (!reorder) {
        home()
        return undefined
      }
      const drawn = new Map<string, number>()
      current.keys.forEach((key, index) => {
        drawn.set(key, (current.rects[index]?.y ?? 0) + (targets.current.get(key) ?? 0))
      })
      pending.current = {
        order: moveItem(current.keys, current.from, current.to),
        lift: current,
        drawn,
      }
      live.current.onReorder(reorder)
      return reorder
    },
    [home],
  )

  // After a drop: if the app took the new order, every row is now laid out
  // where the move puts it, so each starts where it was drawn and slides to
  // zero. If it refused, the rows are where they were and slide home.
  useLayoutEffect(() => {
    const drop = pending.current
    if (!drop) return
    pending.current = undefined
    if (!sameOrder(keys, drop.order)) {
      home()
      return
    }
    const { rects, from, to } = drop.lift
    const offsets = sortableOffsets(rects, from, to)
    drop.lift.keys.forEach((key, index) => {
      const laidOut = (rects[index]?.y ?? 0) + (offsets[index]?.y ?? 0)
      slide(key, 0, (drop.drawn.get(key) ?? laidOut) - laidOut)
    })
  })

  const rootLook = [className ? hozoClasses(className) : undefined, hozoAuthoredStyle(style)]
  const rowLook = [
    itemClassName ? hozoClasses(itemClassName) : undefined,
    hozoAuthoredStyle(itemStyle),
  ]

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
          lifted: isActive,
          disabled: disabled || isDisabled?.(item) === true,
          begin: (handle) => {
            if (lift.current) return false
            moved.current = 0
            lift.current = measure(key, index, 'pointer')
            setActive(key)
            grab(lift.current, handle)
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
            release()
            if (commit(current)) say('dropped', key, current.to)
          },
          cancel: () => {
            if (lift.current?.key !== key) return
            release()
            lift.current = undefined
            setActive(undefined)
            home()
          },
          act: (name) => {
            if (lift.current) return
            const count = live.current.keys.length
            const to = sortableActionTarget(name, index, count)
            if (to === index) return
            const current = measure(key, index, 'keyboard')
            current.to = to
            commit(current)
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
                transform: [{ translateY: shiftOf(key) }],
              },
            ]}
          >
            <SortableRowContext.Provider value={row}>
              {renderItem({ item, index, dragging: isActive })}
            </SortableRowContext.Provider>
          </Animated.View>
        )
      })}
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
  const drag = useDrag1D({
    axis: 'y',
    disabled: row.disabled,
    canStart: () => row.begin(host.current),
    onMove: row.drag,
    onEnd: row.end,
    onCancel: row.cancel,
  })
  const actions = row.disabled
    ? []
    : sortableActions(row.index, row.count).map(({ name, label }) => ({
        name,
        label: message(label),
      }))
  return (
    <View
      ref={host}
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
