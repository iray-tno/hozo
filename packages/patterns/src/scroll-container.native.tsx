import { type ComponentRef, type ReactNode, useRef } from 'react'
import {
  ScrollView,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native'

/** Only these child-layout properties belong to the scroll content, not its viewport. */
const contentKeys = new Set([
  'flexDirection',
  'flexWrap',
  'alignItems',
  'justifyContent',
  'alignContent',
  'gap',
  'rowGap',
  'columnGap',
  'padding',
  'paddingHorizontal',
  'paddingVertical',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'paddingStart',
  'paddingEnd',
])

interface Props extends ViewProps {
  enabled?: boolean
  /** The keyboard has taken part of the height, so the field in use may be below the edge. */
  keyboardUp?: boolean
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

/**
 * A real vertical scroll owner, selected only by compiler-adapted overflow.
 * Bounds/border/background stay on the viewport; gap, alignment and padding
 * lay out its content. Passing all of them as ScrollView.style is not equivalent.
 */
export function PatternScrollContainer({ enabled, keyboardUp, style, ...props }: Props) {
  if (!enabled) return <View {...props} style={style} />
  return <ScrollOwner {...props} keyboardUp={keyboardUp} style={style} />
}

function ScrollOwner({ keyboardUp, style, ...props }: Omit<Props, 'enabled'>) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const offset = useRef(0)
  // iOS scrolls to a field when it takes focus, which is before the keyboard
  // has made the viewport shorter. Centred, so what follows the field shows.
  const reveal = () => {
    const field = TextInput.State.currentlyFocusedInput()
    if (!keyboardUp || !field) return
    const viewportHost = scroller.current?.getNativeScrollRef()
    viewportHost?.measureInWindow((_x, top, _width, height) => {
      field.measureInWindow((_fieldX, fieldTop, _fieldWidth, fieldHeight) => {
        if (fieldTop >= top && fieldTop + fieldHeight <= top + height) return
        const y = offset.current + fieldTop + fieldHeight / 2 - (top + height / 2)
        scroller.current?.scrollTo({ y: Math.max(0, y), animated: false })
      })
    })
  }
  const viewport: Record<string, unknown> = { flexGrow: 0, flexShrink: 1 }
  const content: Record<string, unknown> = {}
  const flat = StyleSheet.flatten(style) ?? {}
  for (const [key, value] of Object.entries(flat)) {
    const target = contentKeys.has(key) ? content : viewport
    target[key] = value
  }
  return (
    <ScrollView
      {...props}
      ref={scroller}
      onLayout={reveal}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y
      }}
      scrollEventThrottle={16}
      horizontal={false}
      keyboardShouldPersistTaps="handled"
      scrollEnabled={flat.overflow !== 'hidden'}
      style={viewport}
      contentContainerStyle={content}
    />
  )
}
