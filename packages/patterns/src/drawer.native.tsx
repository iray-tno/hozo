import { hozoTextChildren } from '@hozo/behaviors'
import { PortalProvider } from '@hozo/behaviors/native'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { useHozoProvidedSafeArea } from '@hozo/engine/generated/safe-area'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  type LayoutChangeEvent,
  Modal,
  PanResponder,
  type StyleProp,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import type { HozoDrawerSide } from './drawer-side.ts'
import { useHozoDrawerSide } from './drawer-side-hook.native.ts'
import { useKeyboardRoom } from './keyboard-room.native.ts'
import { useOverlaySlide } from './overlay-slide.native.ts'
import { Pressable } from './pressable.native.tsx'
import { insetPadding } from './safe-area-padding.native.ts'
import { clampToDetents, fractionAfter, restingFraction, travelFor } from './sheet-rules.ts'
import { splitTextStyle } from './text-style.native.ts'

export type { HozoDrawerSide }

export interface HozoDrawerProps {
  open?: boolean
  onClose?: () => void
  accessibilityLabel?: string
  accessibilityLabelledBy?: string
  side?: HozoDrawerSide
  portal?: boolean
  /**
   * Tailwind classes, the same props the Web half takes.
   *
   * On a tag the compiler lowers they are gone by runtime, replaced by a
   * `StyleSheet` entry. Here they arrive as strings and are resolved through
   * the project's candidate map (#886). Each `*Style` prop comes after its class
   * list.
   */
  className?: string
  scrimClassName?: string
  panelClassName?: string
  /** @internal Complete prepared root class contribution (RFC 010). */
  hozoDrawerStyle?: () => StyleProp<ViewStyle>
  /** @internal Complete prepared scrim class contribution (RFC 010). */
  hozoScrimStyle?: () => StyleProp<ViewStyle>
  /** @internal Complete prepared panel class contribution (RFC 010). */
  hozoPanelStyle?: () => StyleProp<ViewStyle | TextStyle>
  style?: StyleProp<ViewStyle>
  scrimStyle?: StyleProp<ViewStyle>
  panelStyle?: StyleProp<ViewStyle>
  testID?: string
  children?: ReactNode
}

/**
 * A modal panel that slides in from the left or right edge, on React Native.
 *
 * This is the half #142 puts the gesture on, and the only half that has one: the
 * Web drawer is asked for "off-canvas sliding nav, focus trapping, scroll lock"
 * and nothing about dragging. The split is not arbitrary. A drawer has no
 * grabber, so a swipe has to drag the panel's own body -- which fights text
 * selection on a desktop and fights nothing at all here, where there is also no
 * Escape key to fall back on.
 *
 * ## The same arithmetic on a different axis, which is what `extent` is for
 *
 * `sheet-rules.ts` is written in terms of "fraction showing", "travel away from
 * open" and "velocity away from open", and knows nothing about which direction
 * away is. So a left-hand drawer negates the horizontal axis and a right-hand one
 * does not, and the module that decides when a flick becomes a dismissal is the
 * one `BottomSheet` already uses. One detent, because a drawer is open or gone --
 * there is no half-open nav.
 *
 * ## No edge swipe to open, deliberately
 *
 * #142 lists one. A closed drawer cannot listen at the screen's edge without
 * keeping an invisible catcher over the application's content the whole time it
 * is closed, which is a decision about the screen rather than about the drawer,
 * and it collides with the platform's own back gestures. It also cannot be the
 * only way in -- nobody who cannot swipe could reach it -- so a trigger exists
 * regardless and this would sit on top of one. `open` is a prop, as with
 * `Dialog`.
 *
 * ## Android's back button works, because this is a `Modal`
 *
 * `onRequestClose` is that button, which is the same thing `BottomSheet` gets and
 * `Popover` cannot. The `escape` accessibility action answers VoiceOver's
 * two-finger scrub, so someone who cannot swipe the panel away still has the
 * platform's own dismissal.
 */
export function HozoDrawer({
  open = false,
  onClose,
  accessibilityLabel,
  side = 'left',
  className,
  scrimClassName,
  panelClassName,
  hozoDrawerStyle,
  hozoScrimStyle,
  hozoPanelStyle,
  style,
  scrimStyle,
  panelStyle,
  testID,
  children,
}: HozoDrawerProps) {
  if (hozoDrawerStyle && className !== undefined)
    throw new Error('Prepared Drawer styles must consume className')
  if (hozoScrimStyle && scrimClassName !== undefined)
    throw new Error('Prepared Drawer styles must consume scrimClassName')
  if (hozoPanelStyle && panelClassName !== undefined)
    throw new Error('Prepared Drawer styles must consume panelClassName')
  const [fraction, setFraction] = useState(1)
  const [width, setWidth] = useState(0)
  const [dragging, setDragging] = useState(false)
  // The panel runs the window's height, under the status bar and the notch
  // at the top and the home indicator at the bottom (#1350).
  const insets = useHozoProvidedSafeArea()
  const keyboard = useKeyboardRoom(open)

  useEffect(() => {
    if (open) setFraction(1)
  }, [open])

  /**
   * Which way is "away".
   *
   * A left-hand drawer leaves to the left, so a negative `dx` is travel and a
   * negative `vx` is speed toward dismissal. A right-hand one is the identity.
   * This single number is the whole of the axis mapping, which is what keeps the
   * arithmetic shared with the bottom sheet.
   */
  const edge = useHozoDrawerSide(side)
  const away = edge === 'left' ? -1 : 1

  const live = useRef({ fraction, width, away, onClose })
  live.current = { fraction, width, away, onClose }

  /** Where the drawer was when the finger went down, so a pan is relative to it. */
  const start = useRef(1)

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only a move takes the responder, so a press on something inside the
        // drawer is still a press. The threshold is horizontal on purpose: a
        // vertical drag belongs to whatever list the drawer is holding.
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_event, state) =>
          Math.abs(state.dx) > 2 && Math.abs(state.dx) > Math.abs(state.dy),
        onPanResponderGrant: () => {
          start.current = live.current.fraction
          setDragging(true)
        },
        onPanResponderMove: (_event, state) => {
          const at = live.current
          if (at.width <= 0) return
          const travel = travelFor(start.current, at.width) + at.away * state.dx
          setFraction(clampToDetents(fractionAfter(travel, at.width), [1]))
        },
        onPanResponderRelease: (_event, state) => {
          const at = live.current
          setDragging(false)
          const landed = restingFraction({
            fraction: at.fraction,
            velocity: at.away * state.vx,
            extent: at.width,
            detents: [1],
          })
          // Open again, for a caller that does not close it. One that does
          // sees it leave from where it was let go.
          setFraction(landed ?? 1)
          if (landed === null) at.onClose?.()
        },
        // Taken by something else before it was let go: back to where it was.
        onPanResponderTerminate: () => {
          setDragging(false)
          setFraction(start.current)
        },
      }),
    [],
  )

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width)
  }, [])
  const slide = useOverlaySlide({
    open,
    axis: 'x',
    extent: width,
    travel: travelFor(fraction, width),
    dragging,
  })
  const translateX = useMemo(
    () => slide.value.interpolate({ inputRange: [0, 1], outputRange: [0, away] }),
    [slide.value, away],
  )

  const panelClassStyle = hozoPanelStyle
    ? hozoPanelStyle()
    : panelClassName
      ? hozoClasses(panelClassName)
      : undefined
  const [panelBox, panelText] = splitTextStyle([panelClassStyle, hozoAuthoredStyle(panelStyle)])
  const rootStyle = [
    hozoDrawerStyle ? hozoDrawerStyle() : className ? hozoClasses(className) : undefined,
    hozoAuthoredStyle(style),
  ]

  // The Web root is a `fixed inset-0` layer, and React Native drops `fixed`:
  // once the root became a row, a right-hand panel was only as tall as its
  // content. Inside a `Modal` the window is the Modal, so filling it is the
  // same layer.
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
            rootStyle,
            // The panel is as tall as the root's content, so it ends where the
            // keyboard starts (#2957).
            insetPadding(rootStyle, { ...insets, bottom: keyboard.room }, ['bottom']),
          ]}
        >
          {/*
          The scrim is the tap that dismisses, which is the alternative for anyone
          who cannot swipe the panel away. Hidden from the accessibility tree
          because `accessibilityViewIsModal` has already said the screen behind is
          unavailable.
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
            accessibilityLabel={accessibilityLabel}
            accessibilityActions={[{ name: 'escape' }]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'escape') onClose?.()
            }}
            testID={testID}
            onLayout={onLayout}
            style={[
              panelBox,
              // Above the keyboard there is no home indicator to clear.
              insetPadding([panelBox, panelStyle], insets, [
                'top',
                ...(keyboard.room > 0 ? [] : (['bottom'] as const)),
                edge,
              ]),
              { transform: [{ translateX }] },
            ]}
            {...pan.panHandlers}
          >
            {hozoTextChildren(children, panelText)}
          </Animated.View>
        </View>
      </PortalProvider>
    </Modal>
  )
}

export {
  HozoDrawer as Drawer,
  type HozoDrawerProps as DrawerProps,
  type HozoDrawerSide as DrawerSide,
}
