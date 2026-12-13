// Scrolling what a SortableList sits in while a row is dragged near its edge,
// Web half. The model says how fast; this finds what to scroll and how far it
// may go.

import { sortableScrollSpeed } from '@hozo/behaviors'

const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll'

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
  const page = document.scrollingElement
  const attempt = (scroller: Element, start: number, end: number) => {
    const speed = sortableScrollSpeed(pointer, start, end)
    // A row picked up beside an edge stays put until it is dragged that way.
    if (speed === 0 || speed * moved <= 0) return false
    const box = list.getBoundingClientRect()
    const hidden = speed > 0 ? box.bottom - end : start - box.top
    if (hidden < 1) return false
    const step = Math.min(Math.ceil((Math.abs(speed) * elapsed) / 1000), hidden)
    const before = scroller.scrollTop
    // 'instant': a page with `scroll-behavior: smooth` would restart its
    // animation every frame and barely move.
    scroller.scrollBy({ top: speed > 0 ? step : -step, behavior: 'instant' })
    return scroller.scrollTop !== before
  }

  for (let node = list.parentElement; node && node !== page; node = node.parentElement) {
    const look = getComputedStyle(node)
    if (scrolls(look.overflowY) && node.scrollHeight > node.clientHeight) {
      const top = node.getBoundingClientRect().top + node.clientTop
      // Only what the window shows of it: the pointer cannot reach an edge
      // that is off screen.
      if (attempt(node, Math.max(top, 0), Math.min(top + node.clientHeight, innerHeight))) return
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
  attempt(page, 0, innerHeight)
}
