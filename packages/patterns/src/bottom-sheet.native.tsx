import { hozoTextChildren, useHozoMessage, useHozoNativeControls } from '@hozo/behaviors'
import { PortalProvider, useDrag1D } from '@hozo/behaviors/native'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { useHozoProvidedSafeArea } from '@hozo/engine/generated/safe-area'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  type LayoutChangeEvent,
  Modal,
  type StyleProp,
  StyleSheet,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { useKeyboardRoom } from './keyboard-room.native.ts'
import { useOverlaySlide } from './overlay-slide.native.ts'
import { type InteractionState, Pressable } from './pressable.native.tsx'
import { insetPadding } from './safe-area-padding.native.ts'
import {
  clampToDetents,
  cycleDetent,
  fractionAfter,
  normalizeDetents,
  restingFraction,
  travelFor,
} from './sheet-rules.ts'
import { splitTextStyle } from './text-style.native.ts'

export interface HozoBottomSheetProps {
  open?: boolean
  onClose?: () => void
  accessibilityLabel?: string
  accessibilityLabelledBy?: string
  detents?: readonly number[]
  defaultDetent?: number
  dismissBelow?: number
  handleAccessibilityLabel?: string
  portal?: boolean
  /**
   * Tailwind classes, the same props the Web half takes.
   *
   * On a tag the compiler lowers they are gone by runtime, replaced by a
   * `StyleSheet` entry. Here they arrive as strings and are resolved through
   * the project's candidate map (#886), a pressable handle or scrim with its
   * interaction state. Each `*Style` prop comes after its class list.
   */
  className?: string
  scrimClassName?: string
  sheetClassName?: string
  handleClassName?: string
  /** The bar inside the handle; see the Web half. */
  handleBarClassName?: string
  style?: StyleProp<ViewStyle>
  scrimStyle?: StyleProp<ViewStyle>
  sheetStyle?: StyleProp<ViewStyle>
  handleStyle?: StyleProp<ViewStyle>
  handleBarStyle?: StyleProp<ViewStyle>
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoBottomSheetStyle?: () => StyleProp<ViewStyle>
  /** @internal Complete prepared scrim class contribution (RFC 010). */
  hozoScrimStyle?: () => StyleProp<ViewStyle>
  /** @internal Complete prepared sheet class contribution (RFC 010). */
  hozoSheetStyle?: () => StyleProp<ViewStyle | TextStyle>
  /**
   * @internal Complete prepared class contribution for the handle (#1458).
   * The real pressable supplies its state; decoration supplies no state.
   * A producer must consume handleClassName, including any opaque residual,
   * rather than resolving the same input again through both routes.
   */
  hozoHandleStyle?: (state: InteractionState | undefined) => StyleProp<ViewStyle>
  /** @internal Complete prepared handle bar class contribution (RFC 010). */
  hozoHandleBarStyle?: () => StyleProp<ViewStyle>
  /**
   * @internal Experimental partial carrier. Consumes the complete class
   * contribution on the resizable host only; decoration still resolves
   * handleClassName unchanged, including its missing-state diagnostics.
   */
  hozoInteractiveHandleStyle?: (state: InteractionState) => StyleProp<ViewStyle>
  testID?: string
  children?: ReactNode
}

/**
 * A modal sheet that comes up from the bottom edge, on React Native.
 *
 * The same equation as the Web half with two of its parts renamed: `Modal` is
 * `Portal` and the trap at once. `useDrag1D` owns the responder lifecycle, and
 * `sheet-rules.ts` decides which detent a flick lands on. Native's `vy` is
 * already pixels per millisecond, positive downward, so its release projection
 * needs no conversion.
 *
 * ## This is where a sheet is a first-class citizen, and the back button proves it
 *
 * `Popover` on this platform has no answer for Android's back button, because it
 * is not a `Modal` and nothing else receives that event. A sheet *is* a modal, so
 * `onRequestClose` is the back button, and the platform's own dismissal works
 * without anything being invented. That asymmetry is the reason #142 lists
 * `BottomSheet` separately instead of making it a prop on `Popover`.
 *
 * ## `escape`, which is the rotor's dismiss
 *
 * VoiceOver's two-finger scrub and TalkBack's back gesture arrive as the
 * `escape` accessibility action. Answering it is what makes the sheet dismissible
 * by someone who cannot perform a swipe-down drag, and it is the row #142's
 * Verification Matrix asks a human to confirm.
 *
 * ## Height is measured here, unlike on the Web
 *
 * The Web half slides by a percentage, which resolves against the element's own
 * height and needs no measurement. React Native transforms take pixels, so the
 * panel reports its height through `onLayout`, and waits below the screen until
 * it has one (see `overlay-slide.native.ts`).
 */
export function HozoBottomSheet({
  open = false,
  onClose,
  accessibilityLabel,
  detents,
  defaultDetent,
  dismissBelow,
  handleAccessibilityLabel: handleAccessibilityLabelProp,
  className,
  scrimClassName,
  sheetClassName,
  handleClassName,
  handleBarClassName,
  style,
  scrimStyle,
  sheetStyle,
  handleStyle,
  handleBarStyle,
  hozoBottomSheetStyle,
  hozoScrimStyle,
  hozoSheetStyle,
  hozoHandleStyle,
  hozoHandleBarStyle,
  hozoInteractiveHandleStyle,
  testID,
  children,
}: HozoBottomSheetProps) {
  if (hozoBottomSheetStyle && className !== undefined)
    throw new Error('Prepared BottomSheet root styles must consume className')
  if (hozoScrimStyle && scrimClassName !== undefined)
    throw new Error('Prepared BottomSheet scrim styles must consume scrimClassName')
  if (hozoSheetStyle && sheetClassName !== undefined)
    throw new Error('Prepared BottomSheet sheet styles must consume sheetClassName')
  if (hozoHandleStyle && hozoInteractiveHandleStyle)
    throw new Error('BottomSheet handle styles cannot use both prepared carriers')
  if (hozoHandleStyle && handleClassName !== undefined)
    throw new Error('Prepared BottomSheet handle styles must consume handleClassName')
  if (hozoHandleBarStyle && handleBarClassName !== undefined)
    throw new Error('Prepared BottomSheet handleBar styles must consume handleBarClassName')
  const interactiveHandleStyle = hozoInteractiveHandleStyle ?? hozoHandleStyle
  const nativeControls = useHozoNativeControls()
  // A string from the prop, then the project's i18n, then English;
  // `locale` the same way (decision 008).
  const message = useHozoMessage()
  const handleAccessibilityLabel = message(
    'hozo.bottomSheet.handle',
    {},
    handleAccessibilityLabelProp,
  )
  const stops = useMemo(() => normalizeDetents(detents), [detents])
  const largest = stops[stops.length - 1] as number
  const openAt = clampToDetents(defaultDetent ?? largest, stops)

  const [fraction, setFraction] = useState(openAt)
  const [height, setHeight] = useState(0)
  // The sheet stands on the bottom edge, so its last line has to clear the
  // home indicator and the gesture handle (#1346).
  const insets = useHozoProvidedSafeArea()
  const keyboard = useKeyboardRoom(open)

  useEffect(() => {
    if (open) setFraction(openAt)
  }, [open, openAt])

  /** Where the sheet was when the finger went down, so a pan is relative to it. */
  const start = useRef({ fraction: openAt, height: 0 })
  const drag = useDrag1D({
    axis: 'y',
    disabled: !open || height <= 0,
    nativeActivationDistance: 2,
    onStart() {
      start.current = { fraction, height }
    },
    onMove(delta) {
      const at = start.current
      const travel = travelFor(at.fraction, at.height) + delta
      setFraction(clampToDetents(fractionAfter(travel, at.height), stops))
    },
    onEnd(delta, { velocity }) {
      const at = start.current
      const travel = travelFor(at.fraction, at.height) + delta
      const landed = restingFraction({
        fraction: clampToDetents(fractionAfter(travel, at.height), stops),
        velocity,
        extent: at.height,
        detents: stops,
        dismissBelow,
      })
      // Back to where it was lifted from, for a caller that does not close it.
      // One that does sees it leave from where it was let go.
      setFraction(landed ?? at.fraction)
      if (landed === null) onClose?.()
    },
    onCancel() {
      setFraction(start.current.fraction)
    },
  })

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setHeight(event.nativeEvent.layout.height)
  }, [])
  const slide = useOverlaySlide({
    open,
    axis: 'y',
    extent: height,
    travel: travelFor(fraction, height),
    dragging: drag.dragging,
  })

  if (nativeControls?.bottomSheet) {
    const nativeSheet = nativeControls.bottomSheet({
      open,
      onClose,
      accessibilityLabel,
      detents: stops,
      defaultDetent: openAt,
      dismissBelow,
      handleAccessibilityLabel,
      testID,
      children,
      className,
      sheetClassName,
      style,
      sheetStyle,
    })
    if (nativeSheet !== null && nativeSheet !== undefined) return nativeSheet
  }

  const resizable = stops.length > 1
  const bar =
    handleBarClassName || handleBarStyle || hozoHandleBarStyle ? (
      <View
        style={[
          hozoHandleBarStyle
            ? hozoHandleBarStyle()
            : handleBarClassName
              ? hozoClasses(handleBarClassName)
              : undefined,
          hozoAuthoredStyle(handleBarStyle),
        ]}
      />
    ) : null
  const rootClassStyle = hozoBottomSheetStyle
    ? hozoBottomSheetStyle()
    : className
      ? hozoClasses(className)
      : undefined
  const sheetClassStyle = hozoSheetStyle
    ? hozoSheetStyle()
    : sheetClassName
      ? hozoClasses(sheetClassName)
      : undefined
  const authoredSheetStyle = hozoAuthoredStyle(sheetStyle)
  const [sheetBox, sheetText] =
    sheetClassStyle !== undefined || authoredSheetStyle !== undefined
      ? splitTextStyle([sheetClassStyle, authoredSheetStyle])
      : [undefined, undefined]

  const authoredMaxHeight = StyleSheet.flatten(sheetBox as StyleProp<ViewStyle>)?.maxHeight
  const ownMaxHeight =
    typeof authoredMaxHeight === 'number' ? authoredMaxHeight : Number.POSITIVE_INFINITY

  // The root is the layer over the window: `fixed inset-0` on the Web. React
  // Native has no `fixed` and drops it, which left `inset-0` on a relative
  // box -- a root as tall as its content, the sheet at the top of the screen
  // and the scrim behind it only (#1349). Inside a `Modal` the window is the
  // Modal, so filling it is the same layer.
  return (
    <Modal
      visible={slide.visible}
      transparent
      animationType={slide.animationType}
      onRequestClose={open ? onClose : undefined}
    >
      {/* The window is the Modal's now: what opens in it floats in its layer. */}
      <PortalProvider>
        <View
          // On its way out it takes no press and no drag.
          pointerEvents={open ? undefined : 'none'}
          onLayout={keyboard.onLayout}
          style={[
            { flex: 1 },
            rootClassStyle,
            hozoAuthoredStyle(style),
            // A landscape notch is on the left or the right, and the sheet is
            // centred with a maximum width: whether it reaches that edge depends
            // on the screen. Keeping the root's content off the inset holds the
            // sheet clear either way, and the scrim is absolute, so it still
            // covers the strip under the notch.
            // The bottom is the keyboard's, which the sheet then stands on (#2957).
            insetPadding([rootClassStyle, style], { ...insets, bottom: keyboard.room }, [
              'left',
              'right',
              'bottom',
            ]),
          ]}
        >
          {/*
          The scrim is the tap that dismisses, which is the single-pointer
          alternative to dragging the sheet away. Hidden from the accessibility
          tree because `accessibilityViewIsModal` has already said the screen
          behind is unavailable, and a full-screen unnamed button saying it again
          is something a reader has to walk past.
        */}
          <Pressable
            ref={slide.scrimRef}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={(interaction) => [
              hozoScrimStyle
                ? hozoScrimStyle()
                : scrimClassName
                  ? hozoClasses(scrimClassName, { ...interaction })
                  : undefined,
              hozoAuthoredStyle(scrimStyle),
            ]}
            onPress={onClose}
          />
          <Animated.View
            accessibilityViewIsModal
            accessibilityRole="none"
            // Carried for the platform to use as the modal's name. Whether it is
            // spoken on entry is a screen reader's decision and a Verification
            // Matrix row, not something this file can assert.
            accessibilityLabel={accessibilityLabel}
            accessibilityActions={[{ name: 'escape' }]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'escape') onClose?.()
            }}
            testID={testID}
            onLayout={onLayout}
            style={[
              sheetBox,
              // Above the keyboard there is no home indicator to clear, and less
              // height: a list in the sheet scrolls in what is left.
              keyboard.room > 0
                ? { maxHeight: Math.min(ownMaxHeight, keyboard.left - insets.top) }
                : insetPadding([sheetClassStyle, sheetStyle], insets, ['bottom']),
              { transform: [{ translateY: slide.value }] },
            ]}
          >
            {resizable ? (
              // Around the button, not on it: React Native's Pressable puts its
              // own responder handlers over any it is given, and the drag never
              // began. From here a finger that moves takes the touch from it.
              <View {...drag.handlers}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={handleAccessibilityLabel}
                  style={(interaction) => [
                    interactiveHandleStyle
                      ? interactiveHandleStyle(interaction)
                      : handleClassName
                        ? hozoClasses(handleClassName, { ...interaction })
                        : undefined,
                    hozoAuthoredStyle(handleStyle),
                  ]}
                  onPress={() => {
                    const next = cycleDetent(fraction, stops)
                    if (next !== null) setFraction(next)
                  }}
                >
                  {bar}
                </Pressable>
              </View>
            ) : (
              <DecorativeHandle
                handleClassName={handleClassName}
                handleStyle={handleStyle}
                hozoHandleStyle={hozoHandleStyle}
                handlers={drag.handlers}
              >
                {bar}
              </DecorativeHandle>
            )}
            {hozoTextChildren(children, sheetText)}
          </Animated.View>
        </View>
      </PortalProvider>
    </Modal>
  )
}

// Modal, not `open`, owns the painted lifetime: hidden initial children do not
// render, while iOS retains them until dismiss completes. Defer this eager View
// style computation under that boundary, without an extra native host, state or
// style cache. Pressable's callback is already evaluated inside the actual host.
function DecorativeHandle({
  handleClassName,
  handleStyle,
  hozoHandleStyle,
  handlers,
  children,
}: Pick<
  HozoBottomSheetProps,
  'handleClassName' | 'handleStyle' | 'hozoHandleStyle' | 'children'
> & {
  handlers: ReturnType<typeof useDrag1D>['handlers']
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        hozoHandleStyle
          ? hozoHandleStyle(undefined)
          : handleClassName
            ? hozoClasses(handleClassName)
            : undefined,
        hozoAuthoredStyle(handleStyle),
      ]}
      {...handlers}
    >
      {children}
    </View>
  )
}

export { HozoBottomSheet as BottomSheet, type HozoBottomSheetProps as BottomSheetProps }
