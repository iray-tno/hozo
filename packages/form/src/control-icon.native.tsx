import { hozoTextChildren } from '@hozo/behaviors'
import { HozoInheritedPaintContext } from '@hozo/engine/generated/text-inheritance-protocol'
import { type ReactNode, useContext, useMemo } from 'react'
import { type StyleProp, StyleSheet, Text, type TextStyle, View } from 'react-native'

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const

/**
 * The icon of a control that has a name of its own, hidden from readers.
 *
 * Text is a `Text` in the control's style. A drawn icon stands in a `View`, and
 * is given the control's text colour to draw with (decision 013), as
 * `currentColor` has on the Web.
 */
export function ControlIcon({
  children,
  style,
}: {
  children: ReactNode
  style?: StyleProp<TextStyle>
}) {
  const surrounding = useContext(HozoInheritedPaintContext)
  const color = StyleSheet.flatten(style)?.color as string | undefined
  const paint = useMemo(() => (color === undefined ? surrounding : { color }), [color, surrounding])
  if (typeof children === 'string' || typeof children === 'number')
    return (
      <Text {...HIDDEN} style={style}>
        {children}
      </Text>
    )
  return (
    <View {...HIDDEN}>
      <HozoInheritedPaintContext.Provider value={paint}>
        {hozoTextChildren(children, style)}
      </HozoInheritedPaintContext.Provider>
    </View>
  )
}
