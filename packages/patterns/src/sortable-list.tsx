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
// and a refused drop that sends a row home are all the same case. So is an
// order the app changed itself; `BeforeReorder` reads the boxes for that one.

import {
  Portal,
  type SortableActive,
  type SortableInsertion,
  type SortableLayout,
  type SortablePoint,
  type SortableRect,
  type SortableReorder,
  sortableAnnouncement,
  sortableDropIndex,
  sortableInsertIndex,
  sortableKeyAction,
  sortableListAnnouncement,
  sortableOffsets,
  sortableReorder,
  sortableStep,
  sortableTargetAnnouncement,
  useAnnounce,
  useDrag1D,
  useHozoMessage,
} from '@hozo/behaviors'
import {
  Component,
  type CSSProperties,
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
import { liftRow, type RowLayer } from './sortable-layer.ts'
import { reordered } from './sortable-order.ts'
import { type RowContext, SortableRowContext } from './sortable-row-context.web.ts'
import {
  type Away,
  awayAt,
  awayRects,
  awayTo,
  listUnder,
  type ScopedList,
  SortableScopeContext,
} from './sortable-scope.tsx'
import {
  contentOrigin,
  type Extent,
  revealInList,
  type ScrollAxis,
  scrollForDrag,
} from './sortable-scroll.ts'
import { WindowedSortableList } from './sortable-window.web.tsx'

export interface SortableListRenderInfo<T> {
  item: T
  index: number
  /** This row is following a pointer or was picked up by keyboard. */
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
   * dragged row lands, what the arrow keys do and which way the list scrolls;
   * it does not lay anything out itself.
   */
  layout?: SortableLayout
  /** No row can be picked up. */
  disabled?: boolean
  /** This row cannot be picked up; others still move past it. */
  isDisabled?: (item: T) => boolean
  /**
   * Fixed row height in px, enabling windowed rendering for long vertical lists
   * (outside `SortableScope`). Only the visible rows plus `overscan` and any
   * lifted row stay mounted.
   */
  rowHeight?: number
  /** Extra rows mounted above and below the viewport when `rowHeight` is set. Defaults to 5. */
  overscan?: number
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

/** How long a row takes to slide into place, in ms. */
const SLIDE = 150
// The `translate` property, not `transform`: a string naming `transform`
// is a Tailwind candidate to the class scanner, and would ship a `transform`
// rule to every app that installs this package.
const MOTION = `translate ${SLIDE}ms ease`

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

/** The row that was picked up, and the other list it is over, if it is. */
interface Lift extends SortableActive {
  away?: Away
}

/** Whether a lifted row is drawn in a layer of its own; see `liftRow`. */
const hasLayer = () => typeof HTMLElement.prototype.showPopover === 'function'

/** A row's box from the list's origin, without any transform. */
const laidOut = (node: HTMLElement, list: HTMLElement): SortableRect => {
  // Rows share the list's offset parent, unless the list is theirs.
  const own = node.offsetParent === list
  return {
    x: node.offsetLeft - (own ? 0 : list.offsetLeft + list.clientLeft),
    y: node.offsetTop - (own ? 0 : list.offsetTop + list.clientTop),
    width: node.offsetWidth,
    height: node.offsetHeight,
  }
}

const HOME: SortablePoint = { x: 0, y: 0 }

const scrollAxis = (layout: SortableLayout): ScrollAxis => (layout === 'horizontal' ? 'x' : 'y')

/** Where the rows start and end along the axis, with the list's padding. */
function extentOf(list: HTMLElement, rects: readonly SortableRect[], axis: ScrollAxis): Extent {
  const size = axis === 'y' ? 'height' : 'width'
  return {
    start: Math.min(0, ...rects.map((rect) => rect[axis])),
    end: Math.max(
      axis === 'y' ? list.clientHeight : list.clientWidth,
      ...rects.map((rect) => rect[axis] + rect[size]),
    ),
  }
}

/** Show a row moved by key to another list, whichever way that is. */
function revealAway({ list, room: { place }, incoming: { width, height } }: Away) {
  revealInList(list.element, 'x', { start: place.x, end: place.x + width })
  revealInList(list.element, 'y', { start: place.y, end: place.y + height })
}

interface BeforeReorderProps {
  keys: readonly string[]
  read: () => void
}

/**
 * Calls `read` when the rows are about to change places, while they are still
 * where they were. Only a class can be told then: an effect runs after React
 * has moved them, and a render may be long before.
 */
class BeforeReorder extends Component<BeforeReorderProps> {
  override getSnapshotBeforeUpdate(previous: BeforeReorderProps) {
    if (reordered(previous.keys, this.props.keys)) this.props.read()
    return null
  }
  // React warns about the method above without this one.
  override componentDidUpdate() {}
  override render() {
    return null
  }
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
  ordered = false,
  layout = 'vertical',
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
  const scope = useContext(SortableScopeContext)
  if (scope && id === undefined) {
    throw new Error('A SortableList in a SortableScope needs an id')
  }
  const keys = items.map(keyExtractor)
  const rows = useRef(new Map<string, HTMLLIElement>())
  const handles = useRef(new Map<string, HTMLButtonElement>())
  const list = useRef<HTMLUListElement & HTMLOListElement>(null)
  const [active, setActive] = useState<Lift>()
  const [delta, setDelta] = useState(HOME)
  // Boxes read when a row was picked up, in the list's order then.
  const lifted = useRef<SortableRect[]>([])
  // Where every row was drawn just before a change of order, by key.
  const before = useRef<Map<string, SortableRect>>(undefined)
  // The handle that had focus before a change of order, to keep it there,
  // and whether to show it: only when a key made the change.
  const focused = useRef<{ key: string; visible: boolean; instead?: number }>(undefined)

  // The drag in progress: how far the pointer has moved, where it started,
  // and where the list was then. Rows are placed by how far the pointer has
  // moved over the list, so scrolling under a still pointer moves the row too.
  const pointer = useRef<{
    moved: SortablePoint
    start: SortablePoint
    origin: SortablePoint
    /** The corner of the row when it was picked up, in window coordinates. */
    home: SortablePoint
    content: Extent
    frame: number
  }>(undefined)

  // In a scope: the lifted row's copy, and the room made for another's.
  const layer = useRef<RowLayer>(undefined)
  // Where the preview is drawn, and which part of it is under the pointer.
  const [preview, setPreview] = useState<{ host: HTMLElement; grip: SortablePoint }>()
  const [room, setRoom] = useState<SortableInsertion>()
  const previewed = useRef(false)

  const label = accessibilityLabel ?? id ?? ''
  const live = useRef({ items, keys, active, onReorder, itemLabel, layout, label, disabled })
  live.current = { items, keys, active, onReorder, itemLabel, layout, label, disabled }

  const say = useCallback(
    (
      event: Parameters<typeof sortableAnnouncement>[0],
      key: string,
      index: number,
      count?: number,
    ) => {
      const { items, keys, itemLabel } = live.current
      const item = items[keys.indexOf(key)]
      if (item === undefined) return
      const { key: id, params } = sortableAnnouncement(
        event,
        itemLabel(item),
        index,
        count ?? keys.length,
      )
      announce(message(id, params))
    },
    [announce, message],
  )

  /** Read every row's box now, as the starting point of the next animation. */
  const snapshot = useCallback((visible: boolean) => {
    const drawn = new Map<string, SortableRect>()
    for (const [key, node] of rows.current) drawn.set(key, box(node))
    // A row in a layer is drawn where its copy is, not where it sits; one
    // with a preview sits in its place.
    if (layer.current && !previewed.current && live.current.active) {
      drawn.set(live.current.active.key, rectOf(layer.current.box()))
    }
    before.current = drawn
    const current = document.activeElement
    const key = [...handles.current].find(([, node]) => node === current)?.[0]
    focused.current = key === undefined ? undefined : { key, visible }
  }, [])

  /** The same, for an order the app changed without being told of a move. */
  const snapshotOwn = useCallback(() => {
    if (before.current || live.current.active) return
    snapshot(document.activeElement?.matches(':focus-visible') ?? false)
  }, [snapshot])

  // Where each row is laid out, not where it is drawn: a row still sliding
  // from the last change would otherwise be measured mid-slide.
  const readRows = useCallback(
    () =>
      live.current.keys.map((key) => {
        const node = rows.current.get(key)
        return node && list.current
          ? laidOut(node, list.current)
          : { x: 0, y: 0, width: 0, height: 0 }
      }),
    [],
  )
  const measure = useCallback(() => {
    lifted.current = readRows()
  }, [readRows])

  // This list, as the others in its scope see it.
  const self = useMemo(
    (): ScopedList => ({
      id: id ?? '',
      get element() {
        return list.current as HTMLElement
      },
      label: () => live.current.label,
      layout: () => live.current.layout,
      disabled: () => live.current.disabled,
      measure: readRows,
      makeRoom: setRoom,
      expect: (key, from, visible) => {
        snapshot(false)
        before.current?.set(key, from)
        focused.current = { key, visible }
      },
    }),
    [id, readRows, snapshot],
  )
  useEffect(() => scope?.join(self), [scope, self])

  /** Change which list the row is over, or where in it. */
  const goAway = useCallback((current: Lift, away: Away | undefined) => {
    if (current.away && current.away.list !== away?.list) current.away.list.makeRoom(undefined)
    away?.list.makeRoom(away.room)
    return { ...current, away }
  }, [])

  /** The space between this list's rows, for a list too short to have any. */
  const gap = useCallback(() => {
    const [first, second] = lifted.current
    if (!first || !second) return 0
    return live.current.layout === 'vertical'
      ? second.y - first.y - first.height
      : Math.max(0, Math.abs(second.x - first.x) - first.width)
  }, [])

  /** Keep a row moved by key on screen: show the place it is sliding to. */
  const reveal = useCallback((from: number, to: number) => {
    const row = lifted.current[from]
    if (!list.current || !row) return
    const { layout } = live.current
    const axis = scrollAxis(layout)
    const offset = sortableOffsets(lifted.current, from, to, layout)[from] ?? HOME
    const start = row[axis] + offset[axis]
    const size = axis === 'y' ? row.height : row.width
    revealInList(list.current, axis, { start, end: start + size })
  }, [])

  /** Follow the pointer to another list; false while it is over this one. */
  const placeAway = useCallback(
    (current: Lift, at: SortablePoint, finger: SortablePoint) => {
      const row = lifted.current[current.from]
      const over = scope && row ? listUnder(scope.lists(self), finger) : undefined
      if (!over || !row || over === self) return false
      const origin = contentOrigin(over.element)
      const centre = {
        x: at.x + row.width / 2 - origin.x,
        y: at.y + row.height / 2 - origin.y,
      }
      const previous = current.away?.list === over ? current.away : undefined
      const indexAt = (rects: SortableRect[], incoming: Away['incoming']) =>
        sortableInsertIndex(rects, centre, incoming, over.layout())
      if (previous) {
        const index = indexAt(previous.rects, previous.incoming)
        if (index === previous.index) return true
        live.current.active = goAway(current, awayAt(previous, index))
      } else {
        live.current.active = goAway(current, awayTo(over, row, gap(), indexAt))
      }
      setActive(live.current.active)
      return true
    },
    [gap, goAway, scope, self],
  )

  const place = useCallback(() => {
    const drag = pointer.current
    let current = live.current.active
    if (!drag || !list.current || !current) return
    const at = add(drag.home, drag.moved)
    layer.current?.place(at)
    if (placeAway(current, at, add(drag.start, drag.moved))) return
    if (current.away) {
      current = goAway(current, undefined)
      live.current.active = current
      setActive(current)
    }
    const { layout } = live.current
    const origin = contentOrigin(list.current)
    // A line has one way to go: a hand that strays across it moves nothing,
    // unless there is another list to stray to.
    const next = {
      x: !scope && layout === 'vertical' ? 0 : drag.moved.x + drag.origin.x - origin.x,
      y: !scope && layout === 'horizontal' ? 0 : drag.moved.y + drag.origin.y - origin.y,
    }
    // Drawn now as well as rendered: React may render after this frame's
    // scroll has painted, and the row would trail the pointer.
    if (!layer.current) {
      const node = rows.current.get(current.key)
      if (node && (next.x !== 0 || next.y !== 0)) node.style.translate = `${next.x}px ${next.y}px`
      setDelta(next)
    }
    const to = sortableDropIndex(lifted.current, current.from, next, layout)
    if (to === current.to) return
    // Kept here too: a release can come before React has rendered this.
    live.current.active = { ...current, to }
    setActive(live.current.active)
  }, [goAway, placeAway, scope])

  const release = useCallback(() => {
    if (pointer.current) cancelAnimationFrame(pointer.current.frame)
    pointer.current = undefined
  }, [])
  useEffect(() => release, [release])

  // In a scope, or with a preview, the lifted row is drawn in a layer, from
  // when React has rendered it lifted until it is dropped.
  const previewing = renderPreview !== undefined && active?.via === 'pointer'
  const liftedKey = scope || previewing ? active?.key : undefined
  useLayoutEffect(() => {
    const row = liftedKey === undefined ? undefined : rows.current.get(liftedKey)
    if (!row) return
    layer.current = liftRow(row, !previewing)
    const drag = pointer.current
    if (drag) layer.current?.place(add(drag.home, drag.moved))
    previewed.current = previewing && layer.current !== undefined
    if (previewed.current && layer.current && drag) {
      const { width, height } = box(row)
      setPreview({
        host: layer.current.element,
        grip: {
          x: ((drag.start.x - drag.home.x) / width) * 100,
          y: ((drag.start.y - drag.home.y) / height) * 100,
        },
      })
    }
    return () => {
      layer.current?.remove()
      layer.current = undefined
      previewed.current = false
      setPreview(undefined)
    }
  }, [liftedKey, previewing])

  // Moved by key it has no pointer to follow: it goes to the place made for
  // it, and stays there while whatever it is in scrolls.
  const settle = useCallback((transition?: string) => {
    const current = live.current.active
    if (!layer.current || !list.current || current?.via !== 'keyboard') return
    const { away, from, to } = current
    const row = lifted.current[from] ?? HOME
    const offset = sortableOffsets(lifted.current, from, to, live.current.layout)[from] ?? HOME
    layer.current.place(
      away
        ? add(contentOrigin(away.list.element), away.room.place)
        : add(contentOrigin(list.current), add(row, offset)),
      transition,
    )
  }, [])
  const settled = useRef(false)
  useLayoutEffect(() => {
    if (active) settle(settled.current && !reducedMotion() ? MOTION : undefined)
    settled.current = active !== undefined
  }, [active, settle])
  useEffect(() => {
    if (liftedKey === undefined) return
    const stay = () => settle()
    addEventListener('scroll', stay, { capture: true, passive: true })
    return () => removeEventListener('scroll', stay, { capture: true })
  }, [liftedKey, settle])

  const grab = useCallback(
    (key: string, start: SortablePoint) => {
      if (!list.current) return
      let last = performance.now()
      const tick = (now: number) => {
        const drag = pointer.current
        if (!drag || !list.current) return
        // A frame that was late does not jump.
        const elapsed = Math.min(Math.max(now - last, 0), 50)
        last = now
        const { moved } = drag
        const away = live.current.active?.away
        const axis = scrollAxis(away ? away.list.layout() : live.current.layout)
        const element = away ? away.list.element : list.current
        const content = away ? extentOf(element, awayRects(away), axis) : drag.content
        scrollForDrag(element, axis, content, start[axis] + moved[axis], moved[axis], elapsed)
        place()
        drag.frame = requestAnimationFrame(tick)
      }
      pointer.current = {
        moved: HOME,
        start,
        origin: contentOrigin(list.current),
        home: add(
          contentOrigin(list.current),
          lifted.current[live.current.keys.indexOf(key)] ?? HOME,
        ),
        content: extentOf(list.current, lifted.current, scrollAxis(live.current.layout)),
        frame: requestAnimationFrame(tick),
      }
    },
    [place],
  )

  const commit = useCallback(
    (current: SortableActive) => {
      snapshot(current.via === 'keyboard')
      setActive(undefined)
      setDelta(HOME)
      const reorder = sortableReorder(current)
      if (reorder) live.current.onReorder(reorder)
      return reorder
    },
    [snapshot],
  )

  /** Drop in the other list: both slide, and the focus goes with the row. */
  const commitAway = useCallback(
    (current: Lift, away: Away) => {
      const { key, from, via } = current
      const { list: target, index, rects } = away
      const row = rows.current.get(key)
      const item = live.current.items[from]
      if (!scope || !row || item === undefined) return
      const visible = via === 'keyboard'
      const drawn = layer.current ? rectOf(layer.current.box()) : box(row)
      const lists = { from: self.label(), to: target.label() }
      const label = live.current.itemLabel(item)
      const { key: id, params } = target.target
        ? sortableTargetAnnouncement('dropped', label, lists.to)
        : sortableListAnnouncement('dropped', label, lists, index, rects.length + 1)
      snapshot(visible)
      if (target.target && focused.current) focused.current.instead = from
      target.expect(key, drawn, visible)
      target.makeRoom(undefined)
      setActive(undefined)
      setDelta(HOME)
      const origin = { list: self.id, index: from }
      if (target.target) target.target({ key, from: origin })
      else scope.move({ key, from: origin, to: { list: target.id, index } })
      announce(message(id, params))
    },
    [announce, message, scope, self, snapshot],
  )

  /** Take a row lifted by key to the list before or after. */
  const changeList = useCallback(
    (current: Lift, step: 'previousList' | 'nextList') => {
      const row = lifted.current[current.from]
      const item = live.current.items[current.from]
      if (!scope || !row || item === undefined) return
      const lists = scope.lists(self)
      const here = current.away?.list ?? self
      const next = lists[lists.indexOf(here) + (step === 'nextList' ? 1 : -1)]
      if (!next) return
      // A target has no places, so past one it is where it was before.
      const at = current.away && !current.away.list.target ? current.away.index : current.to
      let index: number
      let count = lifted.current.length
      if (next === self) {
        index = Math.min(at, count - 1)
        setActive({ ...goAway(current, undefined), to: index })
        reveal(current.from, index)
      } else {
        const away = awayTo(next, row, gap(), (rects) => Math.min(at, rects.length))
        index = away.index
        count = away.rects.length + 1
        setActive(goAway(current, away))
        revealAway(away)
      }
      const label = live.current.itemLabel(item)
      const { key, params } = next.target
        ? sortableTargetAnnouncement('moved', label, next.label())
        : sortableListAnnouncement(
            'moved',
            label,
            { from: here.label(), to: next.label() },
            index,
            count,
          )
      announce(message(key, params))
    },
    [announce, gap, goAway, message, reveal, scope, self],
  )

  // FLIP: after a change of order commits, start each row where it was
  // drawn and let it slide to where it now is.
  useLayoutEffect(() => {
    const drawn = before.current
    before.current = undefined
    const keep = focused.current
    if (keep !== undefined) {
      // Dropped on a target it is gone: the row now in its place has the focus.
      const key =
        keep.instead === undefined || keys.includes(keep.key)
          ? keep.key
          : (keys[Math.min(keep.instead, keys.length - 1)] ?? '')
      const handle = handles.current.get(key)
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

  const offsets = useMemo(() => {
    if (!active) return undefined
    // Gone to another list, it leaves the place it would leave at the end.
    const to = active.away ? lifted.current.length - 1 : active.to
    return sortableOffsets(lifted.current, active.from, to, layout)
  }, [active, layout])
  const motion = reducedMotion() ? 'none' : MOTION
  const Tag = ordered ? 'ol' : 'ul'

  return (
    <>
      <BeforeReorder keys={keys} read={snapshotOwn} />
      <Tag
        ref={list}
        aria-label={accessibilityLabel}
        className={className}
        style={{ listStyle: 'none', margin: 0, padding: 0, ...style }}
      >
        {items.map((item, index) => {
          const key = keys[index] as string
          const isActive = active?.key === key
          const inPlace = isActive && previewing && hasLayer()
          const inLayer =
            isActive && hasLayer() && (inPlace ? active.away !== undefined : scope !== null)
          const offset = inLayer
            ? undefined
            : isActive && !inPlace
              ? active.via === 'pointer'
                ? delta
                : offsets?.[active.from]
              : (offsets ?? room?.offsets)?.[index]
          const row: RowContext = {
            key,
            index,
            bothWays: scope !== null || renderPreview !== undefined || layout !== 'vertical',
            lifted: isActive,
            disabled: disabled || isDisabled?.(item) === true,
            instructions,
            handleRef: (node) => {
              if (node) handles.current.set(key, node)
              else handles.current.delete(key)
            },
            begin: (at) => {
              if (live.current.active) return false
              measure()
              setActive({ key, from: index, to: index, via: 'pointer' })
              setDelta(HOME)
              grab(key, at)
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
              if (current.away) commitAway(current, current.away)
              else if (commit(current)) say('dropped', key, current.to)
            },
            cancel: () => {
              release()
              const current = live.current.active
              if (current?.key !== key) return
              goAway(current, undefined)
              snapshot(false)
              setActive(undefined)
              setDelta(HOME)
            },
            onKey: (event) => {
              const current = live.current.active
              const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
              const mine = current?.key === key
              const intent = sortableKeyAction(event, mine, layout, rtl)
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
                  if (mine && current?.away) {
                    const { away } = current
                    const to = sortableStep(away.index, intent.action, awayRects(away))
                    if (to === away.index) return
                    const moved = awayAt(away, to)
                    setActive(goAway(current, moved))
                    revealAway(moved)
                    say('moved', key, to, away.rects.length + 1)
                    return
                  }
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
                case 'previousList':
                case 'nextList':
                  if (current) changeList(current, intent.action)
                  return
                case 'drop':
                  if (current?.away) {
                    commitAway(current, current.away)
                    return
                  }
                  if (current) {
                    commit(current)
                    say('dropped', key, current.to)
                  }
                  return
                case 'cancel':
                  if (current) {
                    // A copy has no way home of its own: the row slides there.
                    if (layer.current) snapshot(true)
                    goAway(current, undefined)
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
                // Only its copy shows; the row keeps the focus and the pointer.
                ...(inLayer ? { opacity: 0 } : undefined),
                // The row under a pointer follows it exactly; every other
                // row, and a row moved by key, slides.
                transition: isActive && !inPlace && active.via === 'pointer' ? 'none' : motion,
                translate:
                  offset && (offset.x !== 0 || offset.y !== 0)
                    ? `${offset.x}px ${offset.y}px`
                    : undefined,
              }}
            >
              <SortableRowContext.Provider value={row}>
                {renderItem({ item, index, dragging: isActive })}
              </SortableRowContext.Provider>
            </li>
          )
        })}
      </Tag>
      {preview && active && renderPreview && items[active.from] !== undefined ? (
        <Portal container={preview.host}>
          <div
            style={{
              // As far into the preview as into the row, so that a small one
              // is under the pointer wherever the handle is.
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
        {scope ? ` ${message('hozo.sortable.listInstructions')}` : undefined}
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
    // One axis and what crosses it, for every layout: `axis: 'x'` would
    // count from the right in right-to-left text, and rows have rectangles.
    axis: 'y',
    reportCross: row.bothWays,
    disabled: row.disabled,
    canStart: row.begin,
    onMove: (y, { cross: x = 0 }) => row.drag({ x, y }),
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
      // What a `disabled:` class asks for here: see `accordion.tsx`.
      data-hozo-disabled={row.disabled ? '' : undefined}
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
