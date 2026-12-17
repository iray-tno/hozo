const PHYSICAL = ['Top', 'Right', 'Bottom', 'Left'] as const

/** React Native's own names for what CSS calls by its logical names. */
const LOGICAL: readonly (readonly [native: string, css: string])[] = [
  ['paddingStart', 'paddingInlineStart'],
  ['paddingEnd', 'paddingInlineEnd'],
  ['marginStart', 'marginInlineStart'],
  ['marginEnd', 'marginInlineEnd'],
  ['start', 'insetInlineStart'],
  ['end', 'insetInlineEnd'],
  ['borderStartWidth', 'borderInlineStartWidth'],
  ['borderEndWidth', 'borderInlineEndWidth'],
  ['borderStartColor', 'borderInlineStartColor'],
  ['borderEndColor', 'borderInlineEndColor'],
  ['borderTopStartRadius', 'borderStartStartRadius'],
  ['borderTopEndRadius', 'borderStartEndRadius'],
  ['borderBottomStartRadius', 'borderEndStartRadius'],
  ['borderBottomEndRadius', 'borderEndEndRadius'],
]

/** One length, so it can stand for a single edge. `4px 8px` cannot. */
function isOneLength(value: unknown): boolean {
  return typeof value === 'number' || (typeof value === 'string' && !/[\s(]/.test(value))
}

/**
 * Gives CSS the edges React Native's axis names stand for.
 *
 * Yoga takes the most specific name whatever order the keys are in: an edge,
 * then its axis, then the shorthand. CSS takes the last declaration. So the
 * edges are written out after the shorthand, and the shorthand goes when it
 * can be one of them, since React warns about an update that changes one of a
 * shorthand and its edge, and the author wrote no edge to be warned about.
 */
function projectAxes(style: Record<string, unknown>, box: 'padding' | 'margin'): void {
  const vertical = style[`${box}Vertical`]
  const horizontal = style[`${box}Horizontal`]
  delete style[`${box}Vertical`]
  delete style[`${box}Horizontal`]
  if (vertical == null && horizontal == null) return
  const all = isOneLength(style[box]) ? style[box] : undefined
  if (all !== undefined) delete style[box]
  for (const edge of PHYSICAL) {
    const name = `${box}${edge}`
    const axis = edge === 'Top' || edge === 'Bottom' ? vertical : horizontal
    const value = style[name] ?? axis ?? all
    delete style[name]
    if (value != null) style[name] = value
  }
}

/**
 * Renames what a flattened React Native style says about boxes and lines into
 * what CSS calls it. React DOM drops a name it does not know without a word,
 * so `paddingHorizontal` was no padding at all, and `lineHeight: 20` was
 * twenty lines high rather than twenty pixels.
 *
 * The caller owns this flat object; authored objects are never mutated.
 */
export function projectAuthoredBox(style: Record<string, unknown>): void {
  if ('paddingVertical' in style || 'paddingHorizontal' in style) projectAxes(style, 'padding')
  if ('marginVertical' in style || 'marginHorizontal' in style) projectAxes(style, 'margin')
  for (const [native, css] of LOGICAL) {
    if (!(native in style)) continue
    const value = style[native]
    delete style[native]
    if (value == null) continue
    // Last, because Yoga prefers `start` to the physical edge it lands on.
    delete style[css]
    style[css] = value
  }
  // React DOM leaves `lineHeight` without a unit, where CSS reads a multiple
  // of the font size. React Native has no multiple: the number is a length.
  if (typeof style.lineHeight === 'number') style.lineHeight = `${style.lineHeight}px`
  if ('writingDirection' in style) {
    const direction = style.writingDirection
    delete style.writingDirection
    if (direction === 'ltr' || direction === 'rtl') style.direction = direction
  }
  // `auto` is not a CSS value. It follows the text's direction, as `start` does.
  if (style.textAlign === 'auto') style.textAlign = 'start'
}
