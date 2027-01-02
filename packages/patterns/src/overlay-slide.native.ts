// How a BottomSheet and a Drawer move, on React Native.
//
// `Modal`'s own `slide` moves everything in it, and a scrim is in it: the
// dark layer came up from the edge together with the panel. So the `Modal`
// fades, which is right for the scrim, and the panel slides inside it.
//
// It leaves the way it came. A `Modal` takes its children away the moment it
// is told to close on Android, so it is told only once the panel is out, and
// the scrim is faded by hand meanwhile. The screen behind stays unreachable
// for those 200ms. Under reduced motion nothing slides and the `Modal`'s own
// fade is the whole of it.

import { useHozoEnvironment } from '@hozo/engine/generated/environment'
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react'
import { Animated, Easing, useWindowDimensions, type View } from 'react-native'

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

export interface OverlaySlideState {
  /** How far the panel is from fully open, in pixels. */
  value: Animated.Value
  /** What the `Modal` is told: open, or still on its way out. */
  visible: boolean
  /**
   * The `Modal`'s own: it fades the scrim in, and has nothing left to fade
   * once the panel has slid out.
   */
  animationType: 'fade' | 'none'
  /** For the scrim, which is faded through it while the panel leaves. */
  scrimRef: RefObject<ComponentRef<typeof View> | null>
}

const timing = (value: Animated.Value, toValue: number) =>
  Animated.timing(value, {
    toValue,
    duration: SLIDE_MS,
    easing: Easing.bezier(0, 0, 0.2, 1),
    useNativeDriver: false,
  })

/**
 * The panel's slide, and how long its `Modal` has to stay for it.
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
}: OverlaySlide): OverlaySlideState {
  const reduceMotion = useHozoEnvironment('motion-reduce')
  const window = useWindowDimensions()
  const at = useRef<Animated.Value | null>(null)
  const wasOpen = useRef(false)
  const entered = useRef(false)
  const scrimRef = useRef<ComponentRef<typeof View>>(null)
  const size = useRef(extent)
  size.current = extent
  // Stays true after `open` goes, until the panel is out.
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  // A new value for each opening, set as it renders: the first frame is then
  // off screen whatever size the panel turns out to be. Opened again on its
  // way out, it turns back from where it is.
  if (at.current === null || (open && !wasOpen.current && !shown)) {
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
    const slide = timing(value, travel)
    slide.start()
    return () => slide.stop()
  }, [value, open, extent, travel, dragging, reduceMotion])

  useEffect(() => {
    if (open || !shown) return
    // Read once: the keyboard leaving resizes the panel while it slides.
    const out = size.current
    if (reduceMotion || out <= 0) {
      setShown(false)
      return
    }
    const scrim = scrimRef.current
    const fade = (opacity: number) => scrim?.setNativeProps?.({ style: { opacity } })
    let from: number | undefined
    let gone = false
    const listener = value.addListener(({ value: now }) => {
      from ??= now
      fade(from < out ? Math.min(1, Math.max(0, (out - now) / (out - from))) : 0)
    })
    const slide = timing(value, out)
    slide.start(({ finished }) => {
      if (!finished) return
      gone = true
      setShown(false)
    })
    return () => {
      value.removeListener(listener)
      slide.stop()
      // Opened again before it was out.
      if (!gone) fade(1)
    }
  }, [value, open, shown, reduceMotion])

  return {
    value,
    visible: open || (shown && !reduceMotion && extent > 0),
    animationType: open || reduceMotion ? 'fade' : 'none',
    scrimRef,
  }
}
