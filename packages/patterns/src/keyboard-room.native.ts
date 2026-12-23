/**
 * How much of a `Modal` the keyboard covers (#2957).
 *
 * Nothing moves for the keyboard by itself: iOS never does, and an Android
 * window drawn edge to edge is not resized, whatever `windowSoftInputMode`
 * says. An application can put `KeyboardAvoidingView` around a page, but not
 * around the panel of a `Dialog` or a `BottomSheet`, because the `Modal` and
 * the box that places the panel are drawn here.
 *
 * Measured against the root's own height rather than taken from the
 * keyboard's: where Android does resize the window the root has already
 * shrunk, and the panel is not moved twice.
 */

import { useCallback, useEffect, useState } from 'react'
import {
  Dimensions,
  Keyboard,
  type KeyboardMetrics,
  type LayoutChangeEvent,
  Platform,
} from 'react-native'

/** The top of a keyboard that covers the window's lower edge, or null. */
export function keyboardTop(
  frame: KeyboardMetrics | null | undefined,
  windowWidth: number,
): number | null {
  // With "Prefer Cross-Fade Transitions" iOS reports a hidden keyboard at 0.
  if (!frame || frame.height <= 0 || frame.screenY <= 0) return null
  // A floating keyboard is narrower, and is moved out of the way by hand.
  // Android's two widths differ in the last decimals.
  if (frame.width + 1 < windowWidth) return null
  return frame.screenY
}

export function useKeyboardRoom(open: boolean) {
  const [height, setHeight] = useState(0)
  const [top, setTop] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    const read = (frame: KeyboardMetrics | null | undefined) =>
      setTop(keyboardTop(frame, Dimensions.get('window').width))
    // It may be up already, for a field on the screen behind.
    read(Keyboard.metrics())
    const shown = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow',
      (event) => read(event.endCoordinates),
    )
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTop(null))
    return () => {
      shown.remove()
      hidden.remove()
      setTop(null)
    }
  }, [open])

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setHeight(event.nativeEvent.layout.height)
  }, [])

  return {
    /** For the root of the `Modal`. */
    onLayout,
    /** What the keyboard covers of the root's lower edge. */
    room: top === null ? 0 : Math.max(0, height - top),
    /** What is left above it. */
    left: top === null ? height : Math.min(height, top),
  }
}
