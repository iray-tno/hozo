// Scrolling what a SortableList sits in while a row is dragged near its edge
// or moved by key, Web half. The model says how fast; this finds what to scroll and how far it
// may go.

import { sortableScrollSpeed } from '@hozo/behaviors'

const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll'

/**
 * What the list can be scrolled in, innermost first and the page last, with
 * the part of it the window shows.
 */
function* scrollers(list: HTMLElement): Generator<{ node: Element; start: number; end: number }> {
  const page = document.scrollingElement
  for (let node = list.parentElement; node && node !== page; node = node.parentElement) {
    const look = getComputedStyle(node)
    if (scrolls(look.overflowY) && node.scrollHeight > node.clientHeight) {
      const top = node.getBoundingClientRect().top + node.clientTop
      // Only what the window shows of it: the pointer cannot reach an edge
      // that is off screen.
      yield { node, start: Math.max(top, 0), end: Math.min(top + node.clientHeight, innerHeight) }
    }
    // The page scrolls behind a fixed panel without moving the list in it.
    if (look.position === 'fixed') return
  }
  if (!page) return
  // `overflow: hidden` is how a modal locks the page, and a script can still
  // scroll a page locked that way.
  for (const node of [document.documentElement, document.body]) {
    if (/hidden|clip/.test(getComputedStyle(node).overflowY)) return
  }
  yield { node: page, start: 0, end: innerHeight }
}

/** Scroll by `top` and say how far it went. */
function scrollBy(node: Element, top: number) {
  const before = node.scrollTop
  // 'instant': a page with `scroll-behavior: smooth` would restart its
  // animation every frame and barely move.
  node.scrollBy({ top, behavior: 'instant' })
  return node.scrollTop - before
}

/**
 * Scroll one frame's worth, if the pointer is near an edge. The innermost
 * scroller that can still reveal more of the list moves, then the ones around
 * it, and the page last.
 *
 * It stops where the list ends, not where the scroller does: the dragged row
 * is drawn past the last one, which makes the scroller taller, so "until it
 * cannot scroll" would never come.
 */
export function scrollForDrag(list: HTMLElement, pointer: number, moved: number, elapsed: number) {
  for (const { node, start, end } of scrollers(list)) {
    const speed = sortableScrollSpeed(pointer, start, end)
    // A row picked up beside an edge stays put until it is dragged that way.
    if (speed === 0 || speed * moved <= 0) continue
    const box = list.getBoundingClientRect()
    const hidden = speed > 0 ? box.bottom - end : start - box.top
    if (hidden < 1) continue
    const step = Math.min(Math.ceil((Math.abs(speed) * elapsed) / 1000), hidden)
    if (scrollBy(node, speed > 0 ? step : -step) !== 0) return
  }
}

/**
 * Scroll as little as shows `top` to `bottom`, in pixels from the list's top.
 * `scrollIntoView` cannot do this: it goes by where a row is drawn, and a row
 * that was just moved by key is still sliding there.
 */
export function revealInList(list: HTMLElement, top: number, bottom: number) {
  for (const { node, start, end } of scrollers(list)) {
    // Read again for each: scrolling the one inside has moved the list.
    const origin = list.getBoundingClientRect().top
    const above = origin + top - start
    const below = origin + bottom - end
    // A row taller than the view shows its top.
    if (above < 0 || bottom - top > end - start) scrollBy(node, above)
    else if (below > 0) scrollBy(node, below)
  }
}
