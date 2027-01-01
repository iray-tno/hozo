import { type RefObject, useLayoutEffect, useRef } from 'react'

/** What a React Native text field's ref has here. */
export interface MovableInput {
  focus?: () => void
  isFocused?: () => boolean
}

/**
 * How long after a reorder a blur is taken for Android's. Nothing in the event
 * says whether the move or a person caused it; a person who taps another field
 * this soon after a live update would be sent back, once.
 */
const MOVE_BLUR_MS = 500

/**
 * Keeps the focus in a React Native text field whose row moved (#3262).
 *
 * Moving a row detaches its view for a moment, and Android hands the focus of
 * a detached field to the first field on the screen. React Native only learns
 * of it from the blur that arrives afterwards, and ignores `focus()` on a
 * field it still believes to be focused, so the field is given its focus back
 * from that blur and not from the commit.
 *
 * `order` names the rows in order while a field in them is open, and is null
 * while none is. React puts the focus back itself on the Web: pass null there.
 */
export function useMovedEditorFocus(
  input: RefObject<MovableInput | null>,
  order: string | null,
): () => void {
  const lastOrder = useRef<string | null>(null)
  const restoreUntil = useRef(0)
  // A layout effect, because it runs before any native event is delivered:
  // `isFocused` still answers for the time before the move.
  useLayoutEffect(() => {
    const before = lastOrder.current
    lastOrder.current = order
    if (before === null || order === null) restoreUntil.current = 0
    else if (before !== order)
      restoreUntil.current = input.current?.isFocused?.() ? Date.now() + MOVE_BLUR_MS : 0
  }, [input, order])
  return () => {
    const moved = Date.now() < restoreUntil.current
    restoreUntil.current = 0
    if (moved) input.current?.focus?.()
  }
}
