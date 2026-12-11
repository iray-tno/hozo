// Its own module, with no imports, so a container that only needs this
// (`@hozo/semantics`'s Main, Nav...) does not bundle the whole spread
// translation with it.

export type FocusWithinChange = (focused: boolean) => void
export type FocusHandler = (event: FocusLike) => void
export type FocusLike = {
  currentTarget: { contains(other: unknown): boolean } | null
  relatedTarget: unknown
}

/**
 * `onFocusWithinChange` as the `focus` and `blur` React bubbles (#2686),
 * composed with the element's own handlers.
 *
 * Called only when focus crosses the element's edge, so moving between two
 * fields inside it says nothing. The edge is read off `relatedTarget`: the
 * other side of the move, or `null` when focus goes to the window chrome or
 * to nothing, which is outside too. A portal rendered from inside is outside
 * by this rule, since the DOM, not React, decides `contains`.
 */
export function hozoFocusWithinDomProps(
  onChange: FocusWithinChange | undefined,
  onFocus?: FocusHandler,
  onBlur?: FocusHandler,
): { onFocus?: FocusHandler; onBlur?: FocusHandler } {
  if (typeof onChange !== 'function') return { onFocus, onBlur }
  const inside = (event: FocusLike) =>
    event.relatedTarget != null && event.currentTarget?.contains(event.relatedTarget) === true
  return {
    onFocus(event) {
      onFocus?.(event)
      if (!inside(event)) onChange(true)
    },
    onBlur(event) {
      onBlur?.(event)
      if (!inside(event)) onChange(false)
    },
  }
}
