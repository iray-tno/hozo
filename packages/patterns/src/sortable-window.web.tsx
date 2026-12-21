// Windowed vertical SortableList, Web half (RFC 023, #2727).
//
// Only the rows around the visible slice of the list are mounted, plus the
// active row while it is lifted by pointer or keyboard. Keeping the lifted row
// mounted preserves pointer capture and keyboard focus even after it scrolls
// hundreds of rows past where it started.

import {
  Portal,
  type SortableActive,
  type SortablePoint,
  type SortableRect,
  sortableAnnouncement,
  sortableKeyAction,
  sortableReorder,
  sortableWindowDropIndex,
  sortableWindowRange,
  sortableWindowRowOffset,
  sortableWindowStep,
  sortableWindowTotalHeight,
  useAnnounce,
  useHozoMessage,
} from '@hozo/behaviors'
import { Component, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { liftRow, type RowLayer } from './sortable-layer.ts'
import type { SortableListProps } from './sortable-list.tsx'
import { reordered } from './sortable-order.ts'
import { type RowContext, SortableRowContext } from './sortable-row-context.web.ts'
import { contentOrigin, revealInList, scrollForDrag } from './sortable-scroll.ts'

/** How long a row takes to slide into place, in ms; matches SortableList. */
const SLIDE = 150
// Use `translate`, not `transform`: the class scanner treats `transform` as a
// Tailwind candidate.
const MOTION = `translate ${SLIDE}ms ease`
const DEFAULT_OVERSCAN = 5
const HOME: SortablePoint = { x: 0, y: 0 }

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const rectOf = ({ left, top, width, height }: DOMRect): SortableRect => ({
  x: left,
  y: top,
  width,
  height,
})

const box = (node: Element): SortableRect => rectOf(node.getBoundingClientRect())

const add = (a: SortablePoint, b: SortablePoint) => ({ x: a.x + b.x, y: a.y + b.y })

const hasLayer = () => typeof HTMLElement.prototype.showPopover === 'function'

interface ViewportWindow {
  scrollOffset: number
  viewportHeight: number
}

/**
 * Visible vertical slice of `list` in the list's own coordinate space, clipped
 * to any scrolling or clipping ancestors and the browser viewport.
 */
function measureViewport(list: HTMLElement): ViewportWindow {
  const originY = contentOrigin(list).y
  let clipTop = 0
  let clipBottom = typeof innerHeight === 'number' ? innerHeight : 0
  for (
    let node = list.parentElement;
    node && node !== document.documentElement;
    node = node.parentElement
  ) {
    const look = getComputedStyle(node)
    if (look.overflowY !== 'visible' && node !== document.body) {
      const edge = node.getBoundingClientRect()
      const top = edge.top + node.clientTop
      clipTop = Math.max(clipTop, top)
      clipBottom = Math.min(clipBottom, top + node.clientHeight)
    }
    if (look.position === 'fixed') break
  }
  const visibleTop = Math.max(clipTop, originY)
  return {
    scrollOffset: Math.max(0, clipTop - originY),
    viewportHeight: Math.max(0, clipBottom - visibleTop),
  }
}

interface BeforeReorderProps {
  keys: readonly string[]
  read: () => void
}

class BeforeReorder extends Component<BeforeReorderProps> {
  override getSnapshotBeforeUpdate(previous: BeforeReorderProps) {
    if (reordered(previous.keys, this.props.keys)) this.props.read()
    return null
  }
  override componentDidUpdate() {}
  override render() {
    return null
  }
}

export type WindowedSortableListProps<T> = SortableListProps<T> & {
  rowHeight: number
}

export function WindowedSortableList<T>({
  items,
  keyExtractor,
  itemLabel,
  renderItem,
  renderPreview,
  onReorder,
  accessibilityLabel,
  ordered = false,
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
  const instructions = useId()
  const keys = items.map(keyExtractor)
  const totalHeight = sortableWindowTotalHeight(items.length, rowHeight)

  const viewportRef = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement & HTMLOListElement>(null)
  const rows = useRef(new Map<string, HTMLLIElement>())
  const handles = useRef(new Map<string, HTMLButtonElement>())

  const [viewport, setViewport] = useState<ViewportWindow>({ scrollOffset: 0, viewportHeight: 0 })
  const [active, setActive] = useState<SortableActive>()
  const [deltaY, setDeltaY] = useState(0)

  const before = useRef<Map<string, SortableRect>>(undefined)
  const focused = useRef<{ key: string; visible: boolean }>(undefined)
  const layer = useRef<RowLayer>(undefined)
  const [preview, setPreview] = useState<{ host: HTMLElement; grip: SortablePoint }>()
  const previewed = useRef(false)

  const pointer = useRef<{
    moved: SortablePoint
    start: SortablePoint
    origin: SortablePoint
    home: SortablePoint
    frame: number
  }>(undefined)

  const live = useRef({ items, keys, active, onReorder, itemLabel, rowHeight, overscan })
  live.current = { items, keys, active, onReorder, itemLabel, rowHeight, overscan }

  const syncWindow = useCallback(() => {
    const node = list.current
    if (!node) return
    const next = measureViewport(node)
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
        next.scrollOffset,
        next.viewportHeight,
        pad,
      )
      if (prevRange.start === nextRange.start && prevRange.end === nextRange.end) return prev
      return next
    })
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure window when list geometry changes
  useLayoutEffect(() => {
    syncWindow()
  }, [syncWindow, items.length, rowHeight, overscan])

  useEffect(() => {
    addEventListener('scroll', syncWindow, { capture: true, passive: true })
    // Observe viewport/container size via ResizeObserver rather than a string
    // naming the resize event, which the Tailwind scanner treats as a candidate.
    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => syncWindow())
      observer.observe(document.documentElement)
      if (viewportRef.current) observer.observe(viewportRef.current)
      // Also watch the nearest clipping ancestor when the caller supplies the scroll box.
      for (
        let node = viewportRef.current?.parentElement ?? null;
        node && node !== document.documentElement;
        node = node.parentElement
      ) {
        if (getComputedStyle(node).overflowY !== 'visible') {
          observer.observe(node)
          break
        }
      }
    }
    return () => {
      removeEventListener('scroll', syncWindow, { capture: true })
      observer?.disconnect()
    }
  }, [syncWindow])

  const say = useCallback(
    (
      event: Parameters<typeof sortableAnnouncement>[0],
      key: string,
      index: number,
      count?: number,
    ) => {
      const { items: currentItems, keys: currentKeys, itemLabel: labelOf } = live.current
      const item = currentItems[currentKeys.indexOf(key)]
      if (item === undefined) return
      const { key: id, params } = sortableAnnouncement(
        event,
        labelOf(item),
        index,
        count ?? currentKeys.length,
      )
      announce(message(id, params))
    },
    [announce, message],
  )

  const snapshot = useCallback((visible: boolean) => {
    const drawn = new Map<string, SortableRect>()
    for (const [key, node] of rows.current) drawn.set(key, box(node))
    if (layer.current && !previewed.current && live.current.active) {
      drawn.set(live.current.active.key, rectOf(layer.current.box()))
    }
    before.current = drawn
    const current = document.activeElement
    const key = [...handles.current].find(([, node]) => node === current)?.[0]
    focused.current = key === undefined ? undefined : { key, visible }
  }, [])

  const snapshotOwn = useCallback(() => {
    if (before.current || live.current.active) return
    snapshot(document.activeElement?.matches(':focus-visible') ?? false)
  }, [snapshot])

  const revealIndex = useCallback(
    (index: number) => {
      if (!list.current) return
      const height = live.current.rowHeight
      revealInList(list.current, 'y', { start: index * height, end: (index + 1) * height })
      syncWindow()
    },
    [syncWindow],
  )

  const place = useCallback(() => {
    const drag = pointer.current
    const current = live.current.active
    if (!drag || !list.current || !current) return
    const at = add(drag.home, drag.moved)
    layer.current?.place(at)
    const origin = contentOrigin(list.current)
    const nextY = drag.moved.y + drag.origin.y - origin.y
    if (!layer.current) {
      const node = rows.current.get(current.key)
      if (node) node.style.translate = nextY !== 0 ? `0px ${nextY}px` : ''
      setDeltaY(nextY)
    }
    const to = sortableWindowDropIndex(
      live.current.items.length,
      live.current.rowHeight,
      current.from,
      nextY,
    )
    if (to === current.to) return
    live.current.active = { ...current, to }
    setActive(live.current.active)
  }, [])

  const release = useCallback(() => {
    if (pointer.current) cancelAnimationFrame(pointer.current.frame)
    pointer.current = undefined
  }, [])
  useEffect(() => release, [release])

  const activeIndex = active ? keys.indexOf(active.key) : -1
  useEffect(() => {
    if (!active || activeIndex !== -1) return
    release()
    live.current.active = undefined
    setActive(undefined)
    setDeltaY(0)
  }, [active, activeIndex, release])

  const previewing = renderPreview !== undefined && active?.via === 'pointer'
  const liftedKey = previewing ? active?.key : undefined
  useLayoutEffect(() => {
    const row = liftedKey === undefined ? undefined : rows.current.get(liftedKey)
    if (!row) return
    layer.current = liftRow(row, false)
    const drag = pointer.current
    if (drag) layer.current?.place(add(drag.home, drag.moved))
    previewed.current = layer.current !== undefined
    if (previewed.current && layer.current && drag) {
      const { width, height } = box(row)
      setPreview({
        host: layer.current.element,
        grip: {
          x: width > 0 ? ((drag.start.x - drag.home.x) / width) * 100 : 50,
          y: height > 0 ? ((drag.start.y - drag.home.y) / height) * 100 : 50,
        },
      })
    }
    return () => {
      layer.current?.remove()
      layer.current = undefined
      previewed.current = false
      setPreview(undefined)
    }
  }, [liftedKey])

  const grab = useCallback(
    (index: number, start: SortablePoint) => {
      if (!list.current) return
      let last = performance.now()
      const tick = (now: number) => {
        const drag = pointer.current
        if (!drag || !list.current) return
        const elapsed = Math.min(Math.max(now - last, 0), 50)
        last = now
        const content = {
          start: 0,
          end: sortableWindowTotalHeight(live.current.items.length, live.current.rowHeight),
        }
        scrollForDrag(list.current, 'y', content, start.y + drag.moved.y, drag.moved.y, elapsed)
        syncWindow()
        place()
        drag.frame = requestAnimationFrame(tick)
      }
      const origin = contentOrigin(list.current)
      pointer.current = {
        moved: HOME,
        start,
        origin,
        home: add(origin, { x: 0, y: index * live.current.rowHeight }),
        frame: requestAnimationFrame(tick),
      }
    },
    [place, syncWindow],
  )

  const commit = useCallback(
    (current: SortableActive) => {
      snapshot(current.via === 'keyboard')
      live.current.active = undefined
      setActive(undefined)
      setDeltaY(0)
      const reorder = sortableReorder(current)
      if (reorder) live.current.onReorder(reorder)
      return reorder
    },
    [snapshot],
  )

  useLayoutEffect(() => {
    const drawn = before.current
    before.current = undefined
    const keep = focused.current
    if (keep !== undefined) {
      const handle = handles.current.get(keep.key)
      focused.current = undefined
      if (handle) {
        const here = document.activeElement === handle
        if (!here || handle.matches(':focus-visible') !== keep.visible) {
          if (here) handle.blur()
          handle.focus({ focusVisible: keep.visible })
        }
      }
    }
    if (!drawn) return
    if (reducedMotion()) {
      for (const node of rows.current.values()) node.style.translate = ''
      return
    }
    const touched: HTMLLIElement[] = []
    for (const [key, node] of rows.current) {
      const from = drawn.get(key)
      if (!from) continue
      node.style.transition = 'none'
      node.style.translate = ''
      const now = box(node)
      const dx = from.x - now.x
      const dy = from.y - now.y
      if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) {
        node.style.translate = `${dx}px ${dy}px`
      }
      touched.push(node)
    }
    void touched[0]?.offsetHeight
    for (const node of touched) {
      node.style.transition = MOTION
      node.style.translate = ''
    }
  })

  const range = sortableWindowRange(
    items.length,
    rowHeight,
    viewport.scrollOffset,
    viewport.viewportHeight,
    overscan,
    activeIndex >= 0 ? [activeIndex] : [],
  )
  const motion = reducedMotion() ? 'none' : MOTION
  const Tag = ordered ? 'ol' : 'ul'

  return (
    <>
      <BeforeReorder keys={keys} read={snapshotOwn} />
      <div ref={viewportRef} className={className} style={style}>
        <Tag
          ref={list}
          aria-label={accessibilityLabel}
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            position: 'relative',
            height: totalHeight,
          }}
        >
          {range.indices.map((index) => {
            const item = items[index] as T
            const key = keys[index] as string
            const isActive = active?.key === key
            const inPlace = isActive && previewing && hasLayer()
            const offsetY =
              active === undefined
                ? 0
                : isActive && !inPlace && active.via === 'pointer'
                  ? deltaY
                  : sortableWindowRowOffset(index, active.from, active.to, rowHeight)
            const row: RowContext = {
              key,
              index,
              bothWays: renderPreview !== undefined,
              lifted: isActive,
              disabled: disabled || isDisabled?.(item) === true,
              instructions,
              handleRef: (node) => {
                if (node) handles.current.set(key, node)
                else handles.current.delete(key)
              },
              begin: (at) => {
                if (live.current.active) return false
                const next: SortableActive = { key, from: index, to: index, via: 'pointer' }
                live.current.active = next
                setActive(next)
                setDeltaY(0)
                grab(index, at)
                return true
              },
              drag: (next) => {
                if (live.current.active?.key !== key || !pointer.current) return
                pointer.current.moved = next
                place()
              },
              end: () => {
                const current = live.current.active
                release()
                if (current?.key !== key) return
                if (commit(current)) say('dropped', key, current.to)
              },
              cancel: () => {
                release()
                const current = live.current.active
                if (current?.key !== key) return
                snapshot(false)
                live.current.active = undefined
                setActive(undefined)
                setDeltaY(0)
              },
              onKey: (event) => {
                const current = live.current.active
                const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
                const mine = current?.key === key
                const intent = sortableKeyAction(event, mine, 'vertical', rtl)
                if (!intent || (current && !mine)) return
                if (intent.consume) event.preventDefault()
                switch (intent.action) {
                  case 'lift': {
                    const next: SortableActive = { key, from: index, to: index, via: 'keyboard' }
                    live.current.active = next
                    setActive(next)
                    say('lifted', key, index)
                    return
                  }
                  case 'previous':
                  case 'next':
                  case 'up':
                  case 'down': {
                    if (mine && current) {
                      const to = sortableWindowStep(
                        current.to,
                        intent.action,
                        live.current.items.length,
                      )
                      if (to === current.to) return
                      const moved = { ...current, to }
                      live.current.active = moved
                      setActive(moved)
                      revealIndex(to)
                      say('moved', key, to)
                      return
                    }
                    const to = sortableWindowStep(index, intent.action, live.current.items.length)
                    if (to === index) return
                    revealIndex(to)
                    commit({ key, from: index, to, via: 'keyboard' })
                    say('moved', key, to)
                    return
                  }
                  case 'drop':
                    if (current) {
                      commit(current)
                      say('dropped', key, current.to)
                    }
                    return
                  case 'cancel':
                    if (current) {
                      // Preserve focus when returning from a scrolled window moves the pinned <li>.
                      focused.current = { key, visible: true }
                      live.current.active = undefined
                      setActive(undefined)
                      revealIndex(current.from)
                      say('cancelled', key, current.from)
                    }
                    return
                }
              },
            }
            return (
              <li
                key={key}
                ref={(node) => {
                  if (node) rows.current.set(key, node)
                  else rows.current.delete(key)
                }}
                aria-setsize={items.length}
                aria-posinset={index + 1}
                className={itemClassName}
                data-dragging={isActive ? '' : undefined}
                style={{
                  ...itemStyle,
                  position: 'absolute',
                  top: index * rowHeight,
                  left: 0,
                  right: 0,
                  height: rowHeight,
                  boxSizing: 'border-box',
                  zIndex: isActive ? 1 : undefined,
                  transition: isActive && !inPlace && active.via === 'pointer' ? 'none' : motion,
                  translate: offsetY !== 0 ? `0px ${offsetY}px` : undefined,
                }}
              >
                <SortableRowContext.Provider value={row}>
                  {renderItem({ item, index, dragging: isActive })}
                </SortableRowContext.Provider>
              </li>
            )
          })}
        </Tag>
      </div>
      {preview && active && renderPreview && items[active.from] !== undefined ? (
        <Portal container={preview.host}>
          <div
            style={{
              position: 'absolute',
              left: `${preview.grip.x}%`,
              top: `${preview.grip.y}%`,
              width: 'max-content',
              translate: `-${preview.grip.x}% -${preview.grip.y}%`,
            }}
          >
            {renderPreview({ item: items[active.from] as T, index: active.from })}
          </div>
        </Portal>
      ) : null}
      <span id={instructions} hidden>
        {message('hozo.sortable.instructions')}
      </span>
    </>
  )
}
