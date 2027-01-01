/**
 * Where a list that floats over the page goes, beside the field it belongs to.
 *
 * In the coordinates of the layer that holds the list. The field and the
 * layer are measured in the window, and so is `floor`, the top of a keyboard.
 */

interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface ListPlace {
  left: number
  width: number
  /** One of the two: the edge of the list that touches the field. */
  top?: number
  bottom?: number
  /** What is left on that side, which the list scrolls in. */
  maxHeight: number
  above: boolean
  /** The field has been scrolled out of the layer, or under the keyboard. */
  hidden: boolean
}

/** The Web half's distance between the field and its list. */
const GAP = 4
/** What is left between the list and the edge it grows towards. */
const MARGIN = 8

export function placeList({
  field,
  layer,
  floor,
  height,
  above,
}: {
  field: Box
  layer: Box
  floor: number | null
  /** The list as it is drawn now, which is never taller than its room. */
  height: number
  /** Where it was until now. */
  above: boolean
}): ListPlace {
  const top = field.y - layer.y
  const bottom = top + field.height
  const end = floor === null ? layer.height : Math.min(layer.height, floor - layer.y)
  const below = Math.max(0, end - bottom - GAP - MARGIN)
  const over = Math.max(0, Math.min(top, end) - GAP - MARGIN)
  // A list that went above stays there while it is filtered. It would
  // otherwise change sides as the letters are typed.
  const goesAbove = above ? over >= below : height >= below && over > below
  return {
    left: field.x - layer.x,
    width: field.width,
    ...(goesAbove ? { bottom: layer.height - top + GAP } : { top: bottom + GAP }),
    maxHeight: goesAbove ? over : below,
    above: goesAbove,
    hidden: bottom <= 0 || top >= end,
  }
}

export function samePlace(a: ListPlace | null, b: ListPlace): boolean {
  return (
    a !== null &&
    a.left === b.left &&
    a.width === b.width &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.maxHeight === b.maxHeight &&
    a.hidden === b.hidden
  )
}
