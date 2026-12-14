// A list whose rows the user reorders, Web half (RFC 023).
//
// Controlled: the list measures, moves rows visually and reports
// `{ key, from, to }`; the order the app renders next is the order. Rows are
// keyed, so a row keeps its element -- and its handle keeps focus -- across a
// reorder.
//
// Every change of order animates the same way, whatever caused it: just
// before it, the rows' boxes are read; just after it commits, each row is
// put back where it was drawn and let go (FLIP). A drop, an Alt+arrow move
// and a refused drop that sends a row home are all the same case.

import {
  type SortableActive,
  type SortableRect,
  type SortableReorder,
  sortableAnnouncement,
  sortableDropIndex,
  sortableKeyAction,
  sortableOffsets,
  sortableReorder,
  sortableStep,
  useAnnounce,
  useDrag1D,
  useHozoMessage,
} from '@hozo/behaviors'
import {
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { revealInList, scrollForDrag } from './sortable-scroll.ts'

export interface SortableListRenderInfo<T> {
  item: T
  index: number
  /** This row is following a pointer or was picked up by keyboard. */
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
   * scrolls it. React Native needs it; the Web finds it, and ignores this.
   */
  scrollRef?: RefObject<HTMLElement | null>
  className?: string
  style?: CSSProperties
  itemClassName?: string
  itemStyle?: CSSProperties
}

export interface SortableHandleProps {
  children?: ReactNode
  accessibilityLabel?: string
  className?: string
  style?: CSSProperties
}

interface RowContext {
  key: string
  index: number
  lifted: boolean
  disabled: boolean
  instructions: string
  handleRef: (node: HTMLButtonElement | null) => void
  begin: () => boolean
  drag: (delta: number) => void
  end: () => void
  cancel: () => void
  onKey: (event: KeyboardEvent<HTMLButtonElement>) => void
}

const SortableRowContext = createContext<RowContext | null>(null)

/** How long a row takes to slide into place, in ms. */
const SLIDE = 150
// The `translate` property, not `transform`: a string naming `transform`
// is a Tailwind candidate to the class scanner, and would ship a `transform`
// rule to every app that installs this package.
const MOTION = `translate ${SLIDE}ms ease`

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const box = (node: Element): SortableRect => {
  const rect = node.getBoundingClientRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

/** The box without any transform: rows share an offset parent, so these compare. */
const layout = (node: HTMLElement): SortableRect => ({
  x: node.offsetLeft,
  y: node.offsetTop,
  width: node.offsetWidth,
  height: node.offsetHeight,
})

export function SortableList<T>({
  items,
  keyExtractor,
  itemLabel,
  renderItem,
  onReorder,
  accessibilityLabel,
  disabled = false,
  isDisabled,
  className,
  style,
  itemClassName,
  itemStyle,
}: SortableListProps<T>) {
  const message = useHozoMessage()
  const announce = useAnnounce()
  const instructions = useId()
  const keys = items.map(keyExtractor)
  const rows = useRef(new Map<string, HTMLLIElement>())
  const handles = useRef(new Map<string, HTMLButtonElement>())
  const list = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState<SortableActive>()
  const [delta, setDelta] = useState(0)
  // Boxes read when a row was picked up, in the list's order then.
  const lifted = useRef<SortableRect[]>([])
  // Where every row was drawn just before a change of order, by key.
  const before = useRef<Map<string, SortableRect>>(undefined)
  // The handle that had focus before a change of order, to keep it there,
  // and whether to show it: only when a key made the change.
  const focused = useRef<{ key: string; visible: boolean }>(undefined)

  // The drag in progress: how far the pointer has moved, where it started,
  // and where the list was then. Rows are placed by how far the pointer has
  // moved over the list, so scrolling under a still pointer moves the row too.
  const pointer = useRef<{ moved: number; start: number; listTop: number; frame: number }>(
    undefined,
  )

  const live = useRef({ items, keys, active, onReorder, itemLabel })
  live.current = { items, keys, active, onReorder, itemLabel }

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

  /** Read every row's box now, as the starting point of the next animation. */
  const snapshot = useCallback((visible: boolean) => {
    const drawn = new Map<string, SortableRect>()
    for (const [key, node] of rows.current) drawn.set(key, box(node))
    before.current = drawn
    const current = document.activeElement
    const key = [...handles.current].find(([, node]) => node === current)?.[0]
    focused.current = key === undefined ? undefined : { key, visible }
  }, [])

  // Where each row is laid out, not where it is drawn: a row still sliding
  // from the last change would otherwise be measured mid-slide.
  const measure = useCallback(() => {
    lifted.current = live.current.keys.map((key) => {
      const node = rows.current.get(key)
      return node ? layout(node) : { x: 0, y: 0, width: 0, height: 0 }
    })
  }, [])

  /** Keep a row moved by key on screen: show the place it is sliding to. */
  const reveal = useCallback((from: number, to: number) => {
    const row = lifted.current[from]
    if (!list.current || !row) return
    // Rows share the list's offset parent, unless the list is theirs.
    const node = rows.current.get(live.current.keys[from] as string)
    const origin =
      node?.offsetParent === list.current ? -list.current.clientTop : list.current.offsetTop
    const top = row.y - origin + (sortableOffsets(lifted.current, from, to)[from]?.y ?? 0)
    revealInList(list.current, top, top + row.height)
  }, [])

  const place = useCallback(() => {
    const drag = pointer.current
    const current = live.current.active
    if (!drag || !list.current || !current) return
    const next = drag.moved + drag.listTop - list.current.getBoundingClientRect().top
    // Drawn now as well as rendered: React may render after this frame's
    // scroll has painted, and the row would trail the pointer.
    const node = rows.current.get(current.key)
    if (node && next !== 0) node.style.translate = `0 ${next}px`
    setDelta(next)
    const to = sortableDropIndex(lifted.current, current.from, { x: 0, y: next })
    if (to === current.to) return
    // Kept here too: a release can come before React has rendered this.
    live.current.active = { ...current, to }
    setActive(live.current.active)
  }, [])

  const release = useCallback(() => {
    if (pointer.current) cancelAnimationFrame(pointer.current.frame)
    pointer.current = undefined
  }, [])
  useEffect(() => release, [release])

  const grab = useCallback(
    (key: string) => {
      const handle = handles.current.get(key)
      if (!list.current || !handle) return
      const { y, height } = box(handle)
      let last = performance.now()
      const tick = (now: number) => {
        const drag = pointer.current
        if (!drag || !list.current) return
        // A frame that was late does not jump.
        const elapsed = Math.min(Math.max(now - last, 0), 50)
        last = now
        scrollForDrag(list.current, drag.start + drag.moved, drag.moved, elapsed)
        place()
        drag.frame = requestAnimationFrame(tick)
      }
      pointer.current = {
        moved: 0,
        start: y + height / 2,
        listTop: box(list.current).y,
        frame: requestAnimationFrame(tick),
      }
    },
    [place],
  )

  const commit = useCallback(
    (current: SortableActive) => {
      snapshot(current.via === 'keyboard')
      setActive(undefined)
      setDelta(0)
      const reorder = sortableReorder(current)
      if (reorder) live.current.onReorder(reorder)
      return reorder
    },
    [snapshot],
  )

  // FLIP: after a change of order commits, start each row where it was
  // drawn and let it slide to where it now is.
  useLayoutEffect(() => {
    const drawn = before.current
    before.current = undefined
    const keep = focused.current
    if (keep !== undefined) {
      const handle = handles.current.get(keep.key)
      focused.current = undefined
      // Moving a focused element in the DOM blurs it, and where the browser
      // gives focus back itself (Chromium does), it counts that as a script
      // focus and shows the ring even after a pointer drag.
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
      // `place` may have moved the row past what React last rendered.
      for (const node of rows.current.values()) node.style.translate = ''
      return
    }
    const touched: HTMLLIElement[] = []
    for (const [key, node] of rows.current) {
      const from = drawn.get(key)
      if (!from) continue
      // A slide still running from the last change is replaced, not added to.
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
    // One reflow, so the inverted positions are what the transition starts from.
    void touched[0]?.offsetHeight
    // Every row ends with the transition React rendered for it, since React
    // does not write a style again that it believes is already there.
    for (const node of touched) {
      node.style.transition = MOTION
      node.style.translate = ''
    }
  })

  const offsets = useMemo(
    () => (active ? sortableOffsets(lifted.current, active.from, active.to) : undefined),
    [active],
  )
  const motion = reducedMotion() ? 'none' : MOTION

  return (
    <>
      <ul
        ref={list}
        aria-label={accessibilityLabel}
        className={className}
        style={{ listStyle: 'none', margin: 0, padding: 0, ...style }}
      >
        {items.map((item, index) => {
          const key = keys[index] as string
          const isActive = active?.key === key
          const offset = isActive
            ? active.via === 'pointer'
              ? delta
              : (offsets?.[active.from]?.y ?? 0)
            : (offsets?.[index]?.y ?? 0)
          const row: RowContext = {
            key,
            index,
            lifted: isActive,
            disabled: disabled || isDisabled?.(item) === true,
            instructions,
            handleRef: (node) => {
              if (node) handles.current.set(key, node)
              else handles.current.delete(key)
            },
            begin: () => {
              if (live.current.active) return false
              measure()
              setActive({ key, from: index, to: index, via: 'pointer' })
              setDelta(0)
              grab(key)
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
              if (live.current.active?.key !== key) return
              snapshot(false)
              setActive(undefined)
              setDelta(0)
            },
            onKey: (event) => {
              const current = live.current.active
              const mine = current?.key === key
              const intent = sortableKeyAction(event, mine)
              if (!intent || (current && !mine)) return
              if (intent.consume) event.preventDefault()
              switch (intent.action) {
                case 'lift':
                  measure()
                  setActive({ key, from: index, to: index, via: 'keyboard' })
                  say('lifted', key, index)
                  return
                case 'previous':
                case 'next':
                case 'up':
                case 'down': {
                  if (mine && current) {
                    const to = sortableStep(current.to, intent.action, lifted.current)
                    if (to === current.to) return
                    setActive({ ...current, to })
                    reveal(current.from, to)
                    say('moved', key, to)
                    return
                  }
                  // Alt+arrow: one move, no pick-up.
                  measure()
                  const to = sortableStep(index, intent.action, lifted.current)
                  if (to === index) return
                  // Before the change, so that where the rows slide from is
                  // read after the scroll.
                  reveal(index, to)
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
                    setActive(undefined)
                    reveal(current.from, current.from)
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
              className={itemClassName}
              data-dragging={isActive ? '' : undefined}
              style={{
                ...itemStyle,
                position: 'relative',
                zIndex: isActive ? 1 : undefined,
                // The row under a pointer follows it exactly; every other
                // row, and a row moved by key, slides.
                transition: isActive && active.via === 'pointer' ? 'none' : motion,
                translate: offset ? `0 ${offset}px` : undefined,
              }}
            >
              <SortableRowContext.Provider value={row}>
                {renderItem({ item, index, dragging: isActive })}
              </SortableRowContext.Provider>
            </li>
          )
        })}
      </ul>
      <span id={instructions} hidden>
        {message('hozo.sortable.instructions')}
      </span>
    </>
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
  const drag = useDrag1D({
    axis: 'y',
    disabled: row.disabled,
    canStart: row.begin,
    onMove: row.drag,
    onEnd: row.end,
    onCancel: row.cancel,
  })
  return (
    <button
      type="button"
      ref={row.handleRef}
      aria-label={accessibilityLabel}
      aria-roledescription={message('hozo.sortable.roleDescription')}
      aria-describedby={row.instructions}
      aria-pressed={row.lifted}
      disabled={row.disabled}
      className={className}
      data-dragging={drag.dragging ? '' : undefined}
      style={{
        cursor: row.disabled ? undefined : drag.dragging ? 'grabbing' : 'grab',
        ...style,
        touchAction: 'none',
        userSelect: 'none',
      }}
      {...drag.handlers}
      onKeyDown={row.onKey}
    >
      {children}
    </button>
  )
}
