// Windowed vertical SortableList, Native half (RFC 023, #2727).
//
// Renders an internal ScrollView whose content height is `items.length * rowHeight`
// and mounts only the visible + overscan rows plus the active lifted row. Using
// a dedicated ScrollView instead of FlatList guarantees that the active row is
// never recycled or unmounted while dragged past the initial window, keeping
// its PanResponder touch alive and letting accessibilityActions scroll the
// destination row into view before moving TalkBack/VoiceOver focus to it.

import {
  hozoTextChildren,
  moveItem,
  type SortableActive,
  type SortablePoint,
  type SortableReorder,
  sortableActionTarget,
  sortableAnnouncement,
  sortableReorder,
  sortableWindowDropIndex,
  sortableWindowRange,
  sortableWindowRevealOffset,
  sortableWindowRowOffset,
  sortableWindowTotalHeight,
  useAnnounce,
  useHozoMessage,
} from '@hozo/behaviors'
import { moveAccessibilityFocus } from '@hozo/behaviors/native'
import { useHozoEnvironment } from '@hozo/engine/generated/environment'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { hozoClasses } from '@hozo/engine/project'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Animated, Easing, ScrollView, View } from 'react-native'
import type { SortableListProps } from './sortable-list.native.tsx'
import { type RowContext, SortableRowContext } from './sortable-row-context.native.ts'
import { type ScrollHost, scrollOffsetForDrag, type ViewHost } from './sortable-scroll.native.ts'

/** How long a row takes to slide into place, in ms; matches SortableList. */
const SLIDE = 150
/** CSS `ease`, matching the Web half. */
const EASE = Easing.bezier(0.25, 0.1, 0.25, 1)
const DEFAULT_OVERSCAN = 5
const HOME: SortablePoint = { x: 0, y: 0 }

interface Pending {
  order: string[]
  starts: Map<string, SortablePoint>
  focus?: string | (() => void)
}

interface Drag {
  finger?: SortablePoint
  view?: { start: number; end: number }
  frame?: number
}

const sameOrder = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, index) => key === b[index])

export type WindowedSortableListProps<T> = SortableListProps<T> & {
  rowHeight: number
}

export function WindowedSortableList<T>({
  id,
  items,
  keyExtractor,
  itemLabel,
  renderItem,
  renderPreview,
  onReorder,
  accessibilityLabel,
  disabled = false,
  isDisabled,
  rowHeight,
  overscan = DEFAULT_OVERSCAN,
  className,
  style,
  itemClassName,
  itemStyle,
}: WindowedSortableListProps<T>) {
  const message = useHozoMessage()
  const announce = useAnnounce()
  const reduceMotion = useHozoEnvironment('motion-reduce')
  const keys = items.map(keyExtractor)
  const totalHeight = sortableWindowTotalHeight(items.length, rowHeight)

  const scroller = useRef<ScrollHost>(null)
  const list = useRef<ViewHost>(null)
  const handles = useRef(new Map<string, ViewHost>())
  const shifts = useRef(new Map<string, Animated.ValueXY>())
  const targets = useRef(new Map<string, SortablePoint>())
  const previewShift = useRef(new Animated.ValueXY(HOME))

  const scrollOffsetRef = useRef(0)
  const viewportHeightRef = useRef(0)
  const [viewport, setViewport] = useState({ scrollOffset: 0, viewportHeight: 0 })

  const lift = useRef<SortableActive>(undefined)
  const moved = useRef(HOME)
  const startScroll = useRef(0)
  const dragging = useRef<Drag>(undefined)
  const pending = useRef<Pending>(undefined)
  const mountedRef = useRef<{ key: string; index: number }[]>([])

  const [active, setActive] = useState<string>()
  // Renders again after a refused drop so rows slide back home.
  const [, settle] = useState({})

  const rootLook = [className ? hozoClasses(className) : undefined, hozoAuthoredStyle(style)]
  const rowLook = [
    itemClassName ? hozoClasses(itemClassName) : undefined,
    hozoAuthoredStyle(itemStyle),
  ]

  const live = useRef({
    id,
    items,
    keys,
    onReorder,
    itemLabel,
    renderPreview,
    reduceMotion,
    rowHeight,
    overscan,
  })
  live.current = {
    id,
    items,
    keys,
    onReorder,
    itemLabel,
    renderPreview,
    reduceMotion,
    rowHeight,
    overscan,
  }

  const updateViewport = useCallback((nextScroll: number, nextHeight: number) => {
    const safeScroll = Math.max(0, nextScroll)
    const safeHeight = Math.max(0, nextHeight)
    scrollOffsetRef.current = safeScroll
    viewportHeightRef.current = safeHeight
    setViewport((prev) => {
      const { items: currentItems, rowHeight: height, overscan: pad } = live.current
      const prevRange = sortableWindowRange(
        currentItems.length,
        height,
        prev.scrollOffset,
        prev.viewportHeight,
        pad,
      )
      const nextRange = sortableWindowRange(
        currentItems.length,
        height,
        safeScroll,
        safeHeight,
        pad,
      )
      if (prevRange.start === nextRange.start && prevRange.end === nextRange.end) return prev
      return { scrollOffset: safeScroll, viewportHeight: safeHeight }
    })
  }, [])

  const shiftOf = useCallback((key: string, initialY = 0) => {
    let value = shifts.current.get(key)
    if (!value) {
      const initial = { x: 0, y: initialY }
      value = new Animated.ValueXY(initial)
      shifts.current.set(key, value)
      targets.current.set(key, initial)
    }
    return value
  }, [])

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
      const { items: currentItems, keys: currentKeys, itemLabel: labelOf } = live.current
      const item = currentItems[currentKeys.indexOf(key)]
      if (item === undefined) return
      const { key: id, params } = sortableAnnouncement(
        event,
        labelOf(item),
        index,
        currentKeys.length,
      )
      announce(message(id, params))
    },
    [announce, message],
  )

  const slideMountedSiblings = useCallback(
    (current: SortableActive, to: number) => {
      const height = live.current.rowHeight
      const hasPreview = live.current.renderPreview !== undefined
      for (const entry of mountedRef.current) {
        if (entry.key !== current.key || hasPreview) {
          slide(entry.key, {
            x: 0,
            y: sortableWindowRowOffset(entry.index, current.from, to, height),
          })
        }
      }
    },
    [slide],
  )

  const place = useCallback(() => {
    const current = lift.current
    if (!current) return
    const scrolledY = scrollOffsetRef.current - startScroll.current
    const deltaY = moved.current.y + scrolledY
    const hasPreview = live.current.renderPreview !== undefined
    if (hasPreview) {
      previewShift.current.setValue({ x: moved.current.x, y: deltaY })
    } else {
      follow(current.key, { x: 0, y: deltaY })
    }
    const to = sortableWindowDropIndex(
      live.current.items.length,
      live.current.rowHeight,
      current.from,
      deltaY,
    )
    if (to === current.to) return
    current.to = to
    slideMountedSiblings(current, to)
  }, [follow, slideMountedSiblings])

  const release = useCallback(() => {
    const drag = dragging.current
    dragging.current = undefined
    if (drag?.frame !== undefined) cancelAnimationFrame(drag.frame)
  }, [])
  useEffect(() => release, [release])

  const grab = useCallback(
    (handle: ViewHost | null, at: SortablePoint) => {
      const drag: Drag = {}
      dragging.current = drag
      if (
        handle &&
        typeof handle.measure === 'function' &&
        typeof handle.measureInWindow === 'function'
      ) {
        handle.measure((_x, _y, _width, _height, pageX, pageY) => {
          handle.measureInWindow((x, y) => {
            drag.finger = { x: x + at.x - pageX, y: y + at.y - pageY }
          })
        })
      }
      const nativeScroll = scroller.current?.getNativeScrollRef?.()
      if (nativeScroll && typeof nativeScroll.measureInWindow === 'function') {
        nativeScroll.measureInWindow((_x, y, _width, height) => {
          drag.view = { start: y, end: y + height }
        })
      }
      let last = performance.now()
      const tick = (now: number) => {
        if (dragging.current !== drag) return
        const elapsed = Math.min(Math.max(now - last, 0), 50)
        last = now
        if (drag.finger && drag.view) {
          const distance = moved.current.y
          const total = sortableWindowTotalHeight(live.current.items.length, live.current.rowHeight)
          const offset = scrollOffsetForDrag(
            { view: drag.view, list: { start: 0, end: total }, offset: scrollOffsetRef.current },
            drag.finger.y + distance,
            distance,
            elapsed,
          )
          if (offset !== scrollOffsetRef.current) {
            scrollOffsetRef.current = offset
            scroller.current?.scrollTo({ y: offset, animated: false })
            updateViewport(offset, viewportHeightRef.current)
            place()
          }
        }
        drag.frame = requestAnimationFrame(tick)
      }
      drag.frame = requestAnimationFrame(tick)
    },
    [place, updateViewport],
  )

  const home = useCallback(() => {
    for (const entry of mountedRef.current) slide(entry.key, HOME)
  }, [slide])

  const commit = useCallback(
    (current: SortableActive, focus?: string | (() => void)): SortableReorder | undefined => {
      lift.current = undefined
      setActive(undefined)
      const reorder = sortableReorder(current)
      if (!reorder) {
        home()
        return undefined
      }
      const { keys: currentKeys, rowHeight: height } = live.current
      const starts = new Map<string, SortablePoint>()
      for (const entry of mountedRef.current) {
        const drawn = targets.current.get(entry.key) ?? HOME
        const movedBy = sortableWindowRowOffset(entry.index, current.from, current.to, height)
        starts.set(entry.key, { x: drawn.x, y: drawn.y - movedBy })
      }
      pending.current = {
        order: moveItem(currentKeys, current.from, current.to),
        starts,
        focus,
      }
      settle({})
      live.current.onReorder(reorder)
      return reorder
    },
    [home],
  )

  const activeIndex = active !== undefined ? keys.indexOf(active) : -1
  const range = sortableWindowRange(
    items.length,
    rowHeight,
    viewport.scrollOffset,
    viewport.viewportHeight,
    overscan,
    activeIndex >= 0 ? [activeIndex] : [],
  )

  const mounted = range.indices.map((index) => ({ key: keys[index] as string, index }))
  mountedRef.current = mounted

  useLayoutEffect(() => {
    const drop = pending.current
    pending.current = undefined
    const arrived = drop !== undefined && sameOrder(keys, drop.order)
    if (arrived) {
      for (const entry of mountedRef.current) {
        slide(entry.key, HOME, drop.starts.get(entry.key) ?? HOME)
      }
    } else if (drop) {
      home()
    }
    // Release Animated values for rows that left the window so memory stays O(visible).
    const mountedKeys = new Set(mountedRef.current.map((entry) => entry.key))
    for (const key of shifts.current.keys()) {
      if (mountedKeys.has(key) || key === lift.current?.key) continue
      shifts.current.delete(key)
      targets.current.delete(key)
    }
    if (!arrived || drop.focus === undefined) return
    if (typeof drop.focus === 'function') {
      requestAnimationFrame(drop.focus)
      return
    }
    const handle = handles.current.get(drop.focus)
    if (handle) requestAnimationFrame(() => moveAccessibilityFocus(handle))
  })

  const previewItem =
    renderPreview !== undefined && activeIndex >= 0 ? items[activeIndex] : undefined

  return (
    <ScrollView
      ref={scroller}
      scrollEnabled={active === undefined}
      scrollEventThrottle={16}
      onLayout={(event) => updateViewport(scrollOffsetRef.current, event.nativeEvent.layout.height)}
      onScroll={(event) => {
        updateViewport(event.nativeEvent.contentOffset.y, viewportHeightRef.current)
        if (lift.current) place()
      }}
      style={rootLook}
      contentContainerStyle={{ height: totalHeight }}
    >
      <View
        ref={list}
        accessibilityRole="list"
        accessibilityLabel={accessibilityLabel}
        style={{ position: 'relative', height: totalHeight }}
      >
        {mounted.map(({ key, index }) => {
          const item = items[index] as T
          const isActive = active === key
          const initialOffset =
            lift.current && key !== lift.current.key
              ? sortableWindowRowOffset(index, lift.current.from, lift.current.to, rowHeight)
              : 0
          const row: RowContext = {
            index,
            count: keys.length,
            layout: 'vertical',
            bothWays: renderPreview !== undefined,
            others: [],
            handleRef: (handle) => {
              if (handle) handles.current.set(key, handle)
              else handles.current.delete(key)
            },
            lifted: isActive,
            disabled: disabled || isDisabled?.(item) === true,
            begin: (handle, at) => {
              if (lift.current) return false
              moved.current = HOME
              startScroll.current = scrollOffsetRef.current
              previewShift.current.setValue(HOME)
              lift.current = { key, from: index, to: index, via: 'pointer' }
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
              release()
              if (commit(current)) say('dropped', key, current.to)
            },
            cancel: () => {
              const current = lift.current
              if (current?.key !== key) return
              release()
              lift.current = undefined
              setActive(undefined)
              home()
            },
            act: (name, restore) => {
              if (lift.current) return
              const count = live.current.keys.length
              const to = sortableActionTarget(name, index, count)
              if (to === index) return
              const height = live.current.rowHeight
              const viewHeight = viewportHeightRef.current > 0 ? viewportHeightRef.current : height
              const nextScroll = sortableWindowRevealOffset(
                scrollOffsetRef.current,
                viewHeight,
                to,
                height,
                count,
              )
              if (nextScroll !== scrollOffsetRef.current) {
                scrollOffsetRef.current = nextScroll
                scroller.current?.scrollTo({ y: nextScroll, animated: false })
                updateViewport(nextScroll, viewportHeightRef.current)
              }
              commit({ key, from: index, to, via: 'keyboard' }, restore ?? key)
              say('moved', key, to)
            },
          }
          return (
            <Animated.View
              key={key}
              style={[
                rowLook,
                {
                  position: 'absolute',
                  top: index * rowHeight,
                  left: 0,
                  right: 0,
                  height: rowHeight,
                  zIndex: isActive ? 1 : 0,
                  elevation: isActive ? 4 : 0,
                  transform: shiftOf(key, initialOffset).getTranslateTransform(),
                },
              ]}
            >
              <SortableRowContext.Provider value={row}>
                {renderItem({ item, index, dragging: isActive })}
              </SortableRowContext.Provider>
            </Animated.View>
          )
        })}
        {previewItem !== undefined && renderPreview ? (
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              position: 'absolute',
              top: activeIndex * rowHeight,
              left: 0,
              zIndex: 2,
              elevation: 100,
              transform: previewShift.current.getTranslateTransform(),
            }}
          >
            {hozoTextChildren(renderPreview({ item: previewItem, index: activeIndex }))}
          </Animated.View>
        ) : null}
      </View>
    </ScrollView>
  )
}
