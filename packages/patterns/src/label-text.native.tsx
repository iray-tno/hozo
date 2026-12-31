import { hozoTextChildren } from '@hozo/behaviors'
import type { ReactNode } from 'react'
import { type StyleProp, Text, type TextStyle } from 'react-native'
import { wholeText } from './text-style.native.ts'

/**
 * What a caller gave as a label, a trigger or a slide, with its text in a
 * `Text`. React Native draws no string directly in a `View` or a `Pressable`,
 * and a release build does not say so. Text that is not one string gets there
 * too: a number, or `<>Tell {name}</>`.
 */
export function labelText(content: ReactNode, style: StyleProp<TextStyle>): ReactNode {
  const words = wholeText(content)
  return words === undefined ? hozoTextChildren(content, style) : <Text style={style}>{words}</Text>
}
