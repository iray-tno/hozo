/**
 * A button that acts on the field beside it, on React Native (#2931), where a
 * press does not take focus from a field.
 */
export const hozoFieldButtonProps = {}

/** The key of a key press: a hardware keyboard's. An IME sends none of its own. */
export function hozoFieldKey(event: { nativeEvent?: { key?: string } }): string | undefined {
  return event.nativeEvent?.key
}
