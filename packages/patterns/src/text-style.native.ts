import { hozoSplitTextStyle } from '@hozo/engine'
import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import { type StyleProp, StyleSheet, type TextStyle, type ViewStyle } from 'react-native'

/**
 * The properties a `View` cannot draw and a `Text` can.
 *
 * On the Web a component's colour is inherited by its text; here a style on
 * a `View` or `Pressable` stays there, so `text-white` on a chip or an avatar
 * would colour nothing. A pattern whose text is its own element moves these
 * onto it -- the move the compiler makes for a `View`'s children, done by
 * the component because the compiler never sees the `Text` it draws.
 */
/** `style`, split into what its box draws and what its text does. */
export function splitTextStyle(style: StyleProp<ViewStyle | TextStyle>): [ViewStyle, TextStyle] {
  const [box, text] = hozoSplitTextStyle(StyleSheet.flatten(style) ?? {})
  return [box as ViewStyle, text as TextStyle]
}

/**
 * Children that are all text, as the one string they read as.
 *
 * `{error}{stale ? ' Showing old results.' : ''}` is one sentence in two
 * children. It belongs in one `Text`: a `View` would put each on a line of its
 * own. A fragment is read through, since a prop that takes several children is
 * given one. `undefined` when there is anything else, or nothing.
 */
export function wholeText(children: ReactNode): string | undefined {
  const parts = Children.toArray(children).map((part) => {
    if (typeof part === 'string' || typeof part === 'number') return String(part)
    return isValidElement<{ children?: ReactNode }>(part) && part.type === Fragment
      ? wholeText(part.props.children)
      : undefined
  })
  return parts.length > 0 && parts.every((part) => part !== undefined) ? parts.join('') : undefined
}
