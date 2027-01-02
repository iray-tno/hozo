// The Native half of the box around the drawing.

import { View } from 'react-native'
import type { HiddenBoxProps } from './lanes.tsx'

export function HiddenBox({ width, minHeight, children }: HiddenBoxProps) {
  return (
    <View aria-hidden style={{ flexShrink: 0, alignSelf: 'stretch', width, minHeight }}>
      {children}
    </View>
  )
}
