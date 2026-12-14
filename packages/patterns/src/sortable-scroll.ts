// Scrolling what a SortableList sits in while a row is dragged near its edge
// or moved by key, Web half. The model says how fast; this finds what to
// scroll and how far it may go.

import { type SortablePoint, type SortableRect, sortableScrollSpeed } from '@hozo/behaviors'

/** The way a layout grows, and so the way it is scrolled. */
export type ScrollAxis = 'x' | 'y'

/** From where to where, along the axis. */
export interface Extent {
  start: number
  end: number
}

const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll'

/**
 * Where the list's own content starts, in window coordinates. Not its box:
 * a list that is itself the scroller has a box that stays put.
 */
export function contentOrigin(list: HTMLElement): SortablePoint {
  const box = list.getBoundingClientRect()
  return {
    x: box.left + list.clientLeft - list.scrollLeft,
    y: box.top + list.clientTop - list.scrollTop,
  }
}

/**
 * What the list can be scrolled in, innermost first and the page last, with
 * the part of it the window shows.
 */
function* scrollers(list: HTMLElement, axis: ScrollAxis): Generator<Extent & { node: Element }> {
  const page = document.scrollingElement
  const window = axis === 'y' ? innerHeight : innerWidth
  const overflow = (node: Element) => {
    const look = getComputedStyle(node)
    return axis === 'y' ? look.overflowY : look.overflowX
  }
  for (let node: HTMLElement | null = list; node && node !== page; node = node.parentElement) {
    const [full, shown] =
      axis === 'y' ? [node.scrollHeight, node.clientHeight] : [node.scrollWidth, node.clientWidth]
    if (scrolls(overflow(node)) && full > shown) {
      const box = node.getBoundingClientRect()
      const start = axis === 'y' ? box.top + node.clientTop : box.left + node.clientLeft
      // Only what the window shows of it: the pointer cannot reach an edge
      // that is off screen.
      yield { node, start: Math.max(start, 0), end: Math.min(start + shown, window) }
    }
    // The page scrolls behind a fixed panel without moving the list in it.
    if (getComputedStyle(node).position === 'fixed') return
  }
  if (!page) return
  // `overflow: hidden` is how a modal locks the page, and a script can still
  // scroll a page locked that way.
  for (const node of [document.documentElement, document.body]) {
    if (/hidden|clip/.test(overflow(node))) return
  }
  yield { node: page, start: 0, end: window }
}

/** Scroll by `distance` and say how far it went. */
function scrollBy(node: Element, axis: ScrollAxis, distance: number) {
  const at = () => (axis === 'y' ? node.scrollTop : node.scrollLeft)
  const before = at()
  // 'instant': a page with `scroll-behavior: smooth` would restart its
  // animation every frame and barely move.
  node.scrollBy({ [axis === 'y' ? 'top' : 'left']: distance, behavior: 'instant' })
  return at() - before
}

/**
 * Scroll one frame's worth, if the pointer is near an edge. The innermost
 * scroller that can still reveal more of the list moves, then the ones around
 * it, and the page last.
 *
 * `content` is where the rows were when one was picked up, from the list's
 * origin. Scrolling stops where they end, not where the scroller does: the
 * dragged row is drawn past the last one, which makes the scroller longer,
 * so "until it cannot scroll" would never come.
 */
export function scrollForDrag(
  list: HTMLElement,
  axis: ScrollAxis,
  content: Extent,
  pointer: number,
  moved: number,
  elapsed: number,
) {
  for (const { node, start, end } of scrollers(list, axis)) {
    const speed = sortableScrollSpeed(pointer, start, end)
    // A row picked up beside an edge stays put until it is dragged that way.
    if (speed === 0 || speed * moved <= 0) continue
    const origin = contentOrigin(list)[axis]
    const hidden = speed > 0 ? origin + content.end - end : start - (origin + content.start)
    if (hidden < 1) continue
    const step = Math.min(Math.ceil((Math.abs(speed) * elapsed) / 1000), hidden)
    if (scrollBy(node, axis, speed > 0 ? step : -step) !== 0) return
  }
}

/**
 * Scroll as little as shows `place`, measured from the list's origin.
 * `scrollIntoView` cannot do this: it goes by where a row is drawn, and a row
 * that was just moved by key is still sliding there.
 */
export function revealInList(list: HTMLElement, axis: ScrollAxis, place: Extent) {
  for (const { node, start, end } of scrollers(list, axis)) {
    // Read again for each: scrolling the one inside has moved the list.
    const origin = contentOrigin(list)[axis]
    const before = origin + place.start - start
    const after = origin + place.end - end
    // A row longer than the view shows its start.
    if (before < 0 || place.end - place.start > end - start) scrollBy(node, axis, before)
    else if (after > 0) scrollBy(node, axis, after)
  }
}

/**
 * The part of the list that is not scrolled or cut away, in window
 * coordinates. A list that shows nothing keeps the edge it is hidden behind,
 * so it still has a place to be near.
 */
export function shownBox(list: HTMLElement): SortableRect {
  const box = list.getBoundingClientRect()
  let { left, top, right, bottom } = box
  for (let node = list.parentElement; node; node = node.parentElement) {
    const { overflowX, overflowY, position } = getComputedStyle(node)
    const edge = node.getBoundingClientRect()
    if (overflowX !== 'visible' && node !== document.body) {
      left = Math.min(Math.max(left, edge.left), edge.right)
      right = Math.max(Math.min(right, edge.right), edge.left)
    }
    if (overflowY !== 'visible' && node !== document.body) {
      top = Math.min(Math.max(top, edge.top), edge.bottom)
      bottom = Math.max(Math.min(bottom, edge.bottom), edge.top)
    }
    if (position === 'fixed' || node === document.body) break
  }
  return { x: left, y: top, width: right - left, height: bottom - top }
}
