// Scrolling what a SortableList sits in while a row is dragged near its edge,
// Native half. React Native has no way to ask a view what it scrolls in, so
// the app passes the ScrollView's ref, and this reads the rest from it.
//
// Everything is measured once, when the row is picked up. A measurement is
// asynchronous, and the finger that would otherwise scroll the view is busy
// dragging, so from there on the offset is the one this asked for.

import { sortableScrollSpeed } from '@hozo/behaviors'
import type { ComponentRef } from 'react'
import type { ScrollView, View } from 'react-native'

export type ViewHost = ComponentRef<typeof View>
export type ScrollHost = ComponentRef<typeof ScrollView>

/** Everything along the axis the list is scrolled in. */
export interface DragScroll {
  /** The scroll view's visible part, in window coordinates. */
  view: { start: number; end: number }
  /** The list, in the scrolled content's coordinates. */
  list: { start: number; end: number }
  offset: number
}

/**
 * The offset one frame later, the same when nothing should scroll. It goes as
 * far as shows the list's end and no further; a view already past that stays.
 */
export function scrollOffsetForDrag(
  { view, list, offset }: DragScroll,
  finger: number,
  moved: number,
  elapsed: number,
): number {
  const speed = sortableScrollSpeed(finger, view.start, view.end)
  // A row picked up beside an edge stays put until it is dragged that way.
  if (speed * moved <= 0) return offset
  const next = offset + (speed * elapsed) / 1000
  return speed > 0
    ? Math.max(offset, Math.min(next, list.end - (view.end - view.start)))
    : Math.min(offset, Math.max(next, list.start))
}

/** Measure for a drag; `ready` is not called when there is nothing to scroll. */
export function measureForDrag(
  list: ViewHost,
  scroller: ScrollHost,
  axis: 'x' | 'y',
  ready: (scroll: DragScroll) => void,
) {
  const view = scroller.getNativeScrollRef()
  const content = scroller.getInnerViewRef()
  if (!view || !content) return
  const along = (x: number, y: number) => (axis === 'y' ? y : x)
  view.measureInWindow((x, y, width, height) => {
    const viewStart = along(x, y)
    list.measureInWindow((listX, listY) => {
      list.measureLayout(content, (startX, startY, listWidth, listHeight) => {
        const start = along(startX, startY)
        ready({
          view: { start: viewStart, end: viewStart + along(width, height) },
          list: { start, end: start + along(listWidth, listHeight) },
          offset: start - (along(listX, listY) - viewStart),
        })
      })
    })
  })
}
