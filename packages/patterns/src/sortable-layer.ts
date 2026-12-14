// The lifted row of a list in a SortableScope, drawn above everything (Web).
//
// A row on its way to another list would be cut off by the box its own list
// scrolls in, and drawn under whatever comes later in the page. So the row
// itself stays where it is, invisible but still holding the focus and the
// pointer, and a copy of it is drawn in the browser's top layer, which no
// ancestor clips. The copy goes inside the row: it inherits what the row
// does, and the list gets no child its styles or its reader would count.

import type { SortablePoint } from '@hozo/behaviors'

export interface RowLayer {
  /** Where a preview goes, when the row is not copied. */
  element: HTMLElement
  /** Put the copy's corner at a point of the window, sliding there or not. */
  place: (at: SortablePoint, transition?: string) => void
  /** Where it is drawn now, mid-slide included. */
  box: () => DOMRect
  remove: () => void
}

/** Undefined where the browser has no top layer; the row then moves itself. */
export function liftRow(row: HTMLElement, copied = true): RowLayer | undefined {
  if (typeof row.showPopover !== 'function') return undefined
  const { offsetWidth: width, offsetHeight: height } = row
  const layer = document.createElement('div')
  layer.setAttribute('popover', 'manual')
  layer.setAttribute('aria-hidden', 'true')
  layer.inert = true
  // Undo what browsers give a popover, so that it is only a place to draw.
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0 auto auto 0',
    width: `${width}px`,
    height: `${height}px`,
    maxWidth: 'none',
    maxHeight: 'none',
    margin: '0',
    padding: '0',
    border: '0',
    background: 'none',
    color: 'inherit',
    overflow: 'visible',
    pointerEvents: 'none',
  })
  if (copied) layer.append(copyOf(row))
  row.append(layer)
  layer.showPopover()
  return {
    element: layer,
    place: ({ x, y }, transition = 'none') => {
      layer.style.transition = transition
      layer.style.translate = `${x}px ${y}px`
    },
    box: () => layer.getBoundingClientRect(),
    remove: () => layer.remove(),
  }
}

function copyOf(row: HTMLElement) {
  const copy = row.cloneNode(true) as HTMLElement
  for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id')
  Object.assign(copy.style, {
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    margin: '0',
    opacity: '',
    transition: 'none',
    translate: '',
  })
  copyFocusRing(row, copy)
  return copy
}

/** The copy is never focused, so the ring that says where the keys go is copied. */
function copyFocusRing(row: HTMLElement, copy: HTMLElement) {
  const focused = row.querySelector<HTMLElement>(':focus-visible')
  if (!focused) return
  const at = [...row.querySelectorAll('*')].indexOf(focused)
  const twin = copy.querySelectorAll<HTMLElement>('*')[at]
  const { outline, outlineOffset, boxShadow } = getComputedStyle(focused)
  if (twin) Object.assign(twin.style, { outline, outlineOffset, boxShadow })
}
