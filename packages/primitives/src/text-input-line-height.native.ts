import { Platform, StyleSheet, type TextInputProps, type TextStyle } from 'react-native'

const px = (...values: unknown[]) =>
  values.find((value): value is number => typeof value === 'number') ?? 0

/**
 * A one-line field's style on iOS, with its line height as the field's height.
 *
 * iOS draws the text of a one-line field at the bottom of a taller line, and
 * clips it there: with `text-sm`, 14px text in a 20px line, the tails of "g"
 * and "p" are cut off. React Native also measures the field again from what
 * was typed, which can lose the line height and make the field shorter.
 *
 * Without a line height iOS centres the text in the field. The field keeps the
 * size the line gave it, which is the size it has on the Web and on Android.
 * A field of several lines needs the line height, and draws it correctly.
 */
export function singleLineInputStyle(
  style: TextInputProps['style'],
  multiline: boolean | undefined,
): TextInputProps['style'] {
  if (Platform.OS !== 'ios' || multiline) return style
  const flat = StyleSheet.flatten(style) as TextStyle | undefined
  if (typeof flat?.lineHeight !== 'number') return style
  const { lineHeight, ...rest } = flat
  if (rest.height !== undefined) return rest
  const around =
    rest.boxSizing === 'content-box'
      ? 0
      : px(rest.paddingTop, rest.paddingBlockStart, rest.paddingVertical, rest.padding) +
        px(rest.paddingBottom, rest.paddingBlockEnd, rest.paddingVertical, rest.padding) +
        px(rest.borderTopWidth, rest.borderWidth) +
        px(rest.borderBottomWidth, rest.borderWidth)
  const line = lineHeight + around
  // A minimum in percent stays the author's: the two cannot be compared here.
  if (rest.minHeight !== undefined && typeof rest.minHeight !== 'number') return rest
  return { ...rest, minHeight: Math.max(line, rest.minHeight ?? 0) }
}
