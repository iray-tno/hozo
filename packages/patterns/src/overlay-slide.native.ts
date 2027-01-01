// How a BottomSheet and a Drawer move, on React Native.
//
// `Modal`'s own `slide` moves everything in it, and a scrim is in it: the
// dark layer came up from the edge together with the panel. So the `Modal`
// fades, which is right for the scrim, and the panel slides inside it.
//
// Only the entrance slides. Closing is the `Modal`'s fade: it takes its
// children away the moment it is told to close on Android, and keeping it
// open for an exit of ours would keep the screen behind unreachable too.

import { useHozoEnvironment } from '@hozo/engine/generated/environment'
import { useEffect, useRef } from 'react'
import { Animated, Easing, useWindowDimensions } from 'react-native'

/** `duration-200`, as the Web panel's transition is written. */
const SLIDE_MS = 200

export interface OverlaySlide {
  open: boolean
  axis: 'x' | 'y'
  /** The panel's size along `axis`, or 0 until it has been laid out. */
  extent: number
  /** How far from fully open it rests, or where the finger has it. */
  travel: number
  /** Whether a finger has it: then it is where the finger is, at once. */
  dragging: boolean
}

/**
 * How far the panel is from fully open, in pixels.
 *
 * On the JavaScript driver, because React Native learns where a view that the
 * native driver moved has got to only when it stops, and a button inside the
 * panel is pressed by where it was last known to be.
 */
export function useOverlaySlide({
  open,
  axis,
  extent,
  travel,
  dragging,
}: OverlaySlide): Animated.Value {
  const reduceMotion = useHozoEnvironment('motion-reduce')
  const window = useWindowDimensions()
  const at = useRef<Animated.Value | null>(null)
  const wasOpen = useRef(false)
  const entered = useRef(false)
  // A new value for each opening, set as it renders: the first frame is then
  // off screen whatever size the panel turns out to be. The old one is left
  // where it was, for the frames iOS still draws while the `Modal` fades.
  if (at.current === null || (open && !wasOpen.current)) {
    at.current = new Animated.Value(axis === 'x' ? window.width : window.height)
    entered.current = false
  }
  wasOpen.current = open
  const value = at.current

  useEffect(() => {
    if (!open || extent <= 0) return
    if (!entered.current) {
      entered.current = true
      value.setValue(extent)
    }
    if (dragging || reduceMotion) {
      value.setValue(travel)
      return
    }
    const slide = Animated.timing(value, {
      toValue: travel,
      duration: SLIDE_MS,
      easing: Easing.bezier(0, 0, 0.2, 1),
      useNativeDriver: false,
    })
    slide.start()
    return () => slide.stop()
  }, [value, open, extent, travel, dragging, reduceMotion])

  return value
}
