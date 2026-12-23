/**
 * A button that acts on the field beside it, on the Web (#2931).
 *
 * A press would move focus to the button, and on a phone that closes the
 * keyboard under someone in the middle of a word. Focus stays where it is; a
 * keyboard reaches the button with Tab, and there it keeps the focus.
 */
import type { MouseEvent } from 'react'

export const hozoFieldButtonProps = {
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
}

/** The key of a key press, and whether an IME is using it. */
export function hozoFieldKey(event: {
  key?: string
  keyCode?: number
  nativeEvent?: { isComposing?: boolean }
}): string | undefined {
  // Safari's last one comes after the composition, as key code 229.
  if (event.nativeEvent?.isComposing || event.keyCode === 229) return undefined
  return event.key
}
