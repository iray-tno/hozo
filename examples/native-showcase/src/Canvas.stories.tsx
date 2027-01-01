import {
  CanvasDemo,
  type NavigationProps,
  pinch,
  ViewportDemo,
} from '@hozo/example-showcase/canvas'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useRef } from 'react'
import { type GestureResponderEvent, View } from 'react-native'
import { withScene } from './scene.tsx'

const meta = {
  title: 'Media/Canvas',
  component: CanvasDemo,
  decorators: [withScene],
} satisfies Meta<typeof CanvasDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}

function NativeNavigation({ children, navigate, width, height }: NavigationProps) {
  const previous = useRef<ReturnType<typeof pinch> | undefined>(undefined)
  const clear = () => {
    previous.current = undefined
  }
  function sample(event: GestureResponderEvent) {
    const { touches } = event.nativeEvent
    if (touches.length !== 2) return clear()
    const [a, b] = touches
    if (!a || !b) return clear()
    const next = pinch({ x: a.locationX, y: a.locationY }, { x: b.locationX, y: b.locationY })
    const last = previous.current
    previous.current = next
    if (last && last.distance > 0)
      navigate({ from: last.point, to: next.point, factor: next.distance / last.distance })
  }
  const two = (event: GestureResponderEvent) => event.nativeEvent.touches.length === 2
  return (
    <View
      style={{ width, height }}
      onStartShouldSetResponderCapture={two}
      onMoveShouldSetResponderCapture={two}
      onResponderGrant={sample}
      onResponderMove={sample}
      onResponderEnd={clear}
      onResponderRelease={clear}
      onResponderTerminate={clear}
      onResponderTerminationRequest={() => false}
    >
      {children}
    </View>
  )
}
export const Viewport: StoryObj<typeof meta> = {
  render: () => (
    <ViewportDemo
      Navigation={NativeNavigation}
      hint="Use two fingers to pan or pinch. Tap a station to select it."
    />
  ),
}
