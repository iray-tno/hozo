import { hozoTextChildren } from '@hozo/behaviors'
import { HozoInheritedScope, hozoCallerText } from '@hozo/primitives/generated/inherited-leaves'
import type { ReactNode } from 'react'
import { type StyleProp, Text, type TextStyle, View } from 'react-native'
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

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const

/**
 * The icon of a button that has a name of its own, hidden from readers. A
 * drawn one gets a `View`: inside a `Text` it would stand on the baseline. It is
 * given the button's text styles to inherit, for its colour (decision 013).
 */
export function iconText(icon: ReactNode, style: StyleProp<TextStyle>): ReactNode {
  const words = wholeText(icon)
  return words === undefined ? (
    <View {...HIDDEN}>
      <HozoInheritedScope style={hozoCallerText(style, [])}>
        {hozoTextChildren(icon, style)}
      </HozoInheritedScope>
    </View>
  ) : (
    <Text {...HIDDEN} style={style}>
      {words}
    </Text>
  )
}
