/**
 * React Native's `start` and `end` names as CSS spells them. Rules rather than
 * a table of fourteen pairs, because every `Text` on the Web carries this.
 */
function logicalName(name: string): string {
  if (name === 'start') return 'insetInlineStart'
  if (name === 'end') return 'insetInlineEnd'
  return name
    .replace(/^(padding|margin|border)(?=(Start|End)($|W|C))/, '$1Inline')
    .replace(/^borderTop(?=S|E)/, 'borderStart')
    .replace(/^borderBottom(?=S|E)/, 'borderEnd')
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
function projectAxes(style: Record<string, unknown>, box: string): void {
  const vertical = style[`${box}Vertical`]
  const horizontal = style[`${box}Horizontal`]
  delete style[`${box}Vertical`]
  delete style[`${box}Horizontal`]
  if (vertical == null && horizontal == null) return
  // One length can stand for a single edge. `4px 8px` cannot.
  const all = /[\s(]/.test(String(style[box])) ? undefined : style[box]
  if (all !== undefined) delete style[box]
  for (const edge of ['Top', 'Right', 'Bottom', 'Left']) {
    const name = box + edge
    const value = style[name] ?? (/T|B/.test(edge) ? vertical : horizontal) ?? all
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
  projectAxes(style, 'padding')
  projectAxes(style, 'margin')
  for (const name of Object.keys(style)) {
    const css = logicalName(name)
    if (css === name) continue
    const value = style[name]
    delete style[name]
    if (value == null) continue
    // Last, because Yoga prefers `start` to the physical edge it lands on.
    delete style[css]
    style[css] = value
  }
  // React DOM leaves `lineHeight` without a unit, where CSS reads a multiple
  // of the font size. React Native has no multiple: the number is a length.
  if (typeof style.lineHeight === 'number') style.lineHeight = `${style.lineHeight}px`
  const direction = style.writingDirection
  delete style.writingDirection
  if (direction && direction !== 'auto') style.direction = direction
  // `auto` is not a CSS value. It follows the text's direction, as `start` does.
  if (style.textAlign === 'auto') style.textAlign = 'start'
}
