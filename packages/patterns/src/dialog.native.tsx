import { hozoTextChildren, shouldRestoreFocus } from '@hozo/behaviors'
import { moveAccessibilityFocus, PortalProvider } from '@hozo/behaviors/native'
import { hozoBackdropFilterAdapter } from '@hozo/engine'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { useHozoProvidedSafeArea } from '@hozo/engine/generated/safe-area'
import { hozoClasses } from '@hozo/engine/project'
import {
  type ComponentRef,
  createElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
} from 'react'
import {
  AppState,
  findNodeHandle,
  Modal,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
import { useKeyboardRoom } from './keyboard-room.native.ts'
import { PatternScrollContainer } from './scroll-container.native.tsx'
import { nonControlSlotConstants as nonControlSlotFacts } from './slot-facts.native.ts'
import { splitTextStyle } from './text-style.native.ts'

// TalkBack acceptance sweeps on the reference emulator failed through 175ms
// after Android's window-focus signal and succeeded from 200ms. This is an
// empirical compatibility boundary, not a claim about TalkBack internals.
//
// TalkBack's own log later showed what the boundary is (#484): it drops a focus
// request until it considers the windows settled, which took 246 to 467 ms, and
// then restores focus from its own history. So this wait is on the edge, and
// loses whenever the windows settle late. `@hozo/native` keeps the wait and
// covers the loss: it watches where focus lands and asks again once.
const WINDOW_RESTORE_DELAY_MS = 250
// One measured dismissal emitted no window-focus signal. Keep a later fallback
// for that case; a real signal replaces it before it fires.
const CLOSE_RESTORE_FALLBACK_MS = 500

const SCROLLS_Y = /(?:^|\s)overflow-(?:y-)?(?:auto|scroll)(?:\s|$)/

/**
 * The request this always sent, or `@hozo/native`'s request-and-check when the
 * application has registered it.
 *
 * Which of the two is running is decided once, in `accessibility-focus.native.ts`,
 * and is deliberately invisible here: a dialog with two code paths for this would
 * be a dialog where one of them is the one nobody measured.
 */
function attemptRestore(opener: ComponentRef<typeof View>): void {
  moveAccessibilityFocus(opener)
}

export interface DialogProps {
  /**
   * Tailwind classes, the same prop the Web half takes.
   *
   * On a tag the compiler lowers it is gone by runtime, replaced by a
   * `StyleSheet` entry. Here it arrives as a string and is resolved through
   * the project's candidate map (#886), with the state of the element it
   * styles. Each `*Style` prop comes after its class list.
   */
  className?: string
  open?: boolean
  onClose?: () => void
  /**
   * Call `onClose` when the screen around the panel is pressed. Off by
   * default, as on the Web. The back button and `onClose` stay the way every
   * user closes it, so the backdrop is hidden from screen readers.
   */
  closeOnBackdropPress?: boolean
  /**
   * Classes for a scrim that fills the screen behind the panel (#2786). The
   * panel then takes no press of its own, only its children do, so one that
   * fills the screen too still lets `closeOnBackdropPress` have the rest.
   */
  scrimClassName?: string
  scrimStyle?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  /**
   * The `nativeID` of a view inside that names it. React Native carries it to
   * Android only; iOS has no such relationship, so a dialog read there needs
   * `accessibilityLabel` as well, which this half keeps beside it.
   */
  accessibilityLabelledBy?: string
  accessibilityHint?: string
  /**
   * The control to put accessibility focus back on when the dialog closes.
   *
   * Asked for rather than found, which is the difference between the two
   * platforms. The Web half reads `document.activeElement` when the dialog
   * opens and needs nothing from the caller; React Native has no equivalent
   * -- nothing can be asked what holds accessibility focus -- so the opener
   * has to be handed over.
   *
   * Without it TalkBack lands wherever Android's traversal order puts it once
   * the modal closes. On the acceptance screen that was the email field above
   * the button that had opened the dialog (#462).
   */
  restoreFocusTo?: RefObject<ComponentRef<typeof View> | null> | null
  style?: unknown
  /** @internal The panel is a real bounded vertical scroll container. */
  hozoScrollY?: boolean
  /** @internal Dialog's backdrop is a sibling of its content, never the panel's colour. */
  hozoBackdropStyle?: StyleProp<ViewStyle>
  /**
   * @internal `backdrop:backdrop-blur-*`'s radius in px (#1310).
   *
   * Drawn through the app's backdrop-filter adapter
   * (`configureHozoBackdropFilter`), as a layer behind the panel. Without one
   * the blur is left out and the scrim keeps its colour: a shared component
   * cannot make every app install a blur library, and a dialog that still
   * dims the page is the right fallback, where throwing is not.
   */
  hozoBackdropBlur?: number
  /**
   * Dropped until a device said so.
   *
   * The Web half carries `testID` into `data-testid` like every other
   * universal prop. This one did not have it in the type at all, so
   * `<Dialog testID>` compiled and vanished -- and the emulator's
   * accessibility tree showed the dialog identified by nothing but its
   * label, which is what found it (#297).
   */
  testID?: string
  children?: ReactNode
}

export function Dialog({
  open = false,
  onClose,
  closeOnBackdropPress = false,
  scrimClassName,
  scrimStyle,
  accessibilityLabel,
  accessibilityLabelledBy,
  accessibilityHint,
  restoreFocusTo,
  className,
  style,
  hozoScrollY,
  hozoBackdropStyle,
  hozoBackdropBlur,
  testID,
  children,
}: DialogProps) {
  const keyboard = useKeyboardRoom(open)
  const insets = useHozoProvidedSafeArea()
  // The previous value of `open`, because the restore belongs to the
  // transition and not to the state: an effect that only sees `open === false`
  // also fires on the first render, when nothing was opened and nothing
  // should move.
  const wasOpen = useRef(false)
  const awaitingWindow = useRef(false)
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const closing = wasOpen.current && !open
    wasOpen.current = open
    if (open) {
      awaitingWindow.current = false
      if (restoreTimer.current !== null) {
        clearTimeout(restoreTimer.current)
        restoreTimer.current = null
      }
    }
    if (!closing) return

    const opener = restoreFocusTo?.current
    if (!opener) return

    const handle = findNodeHandle(opener)
    if (!shouldRestoreFocus({ focusable: handle !== null })) return

    // iOS has no second modal window-focus signal and restores on this edge.
    // Android must wait: sending here as well as after the window settles made
    // TalkBack announce the opener repeatedly when both requests landed.
    if (Platform.OS !== 'android') {
      attemptRestore(opener)
      return
    }

    awaitingWindow.current = true
    restoreTimer.current = setTimeout(() => {
      restoreTimer.current = null
      awaitingWindow.current = false
      const fallbackOpener = restoreFocusTo?.current
      if (wasOpen.current || !fallbackOpener || findNodeHandle(fallbackOpener) === null) return
      attemptRestore(fallbackOpener)
    }, CLOSE_RESTORE_FALLBACK_MS)
  }, [open, restoreFocusTo])

  useEffect(() => {
    const subscription = AppState.addEventListener('focus', () => {
      if (!awaitingWindow.current) return
      awaitingWindow.current = false
      if (restoreTimer.current !== null) clearTimeout(restoreTimer.current)
      restoreTimer.current = setTimeout(() => {
        restoreTimer.current = null
        const opener = restoreFocusTo?.current
        if (wasOpen.current || !opener || findNodeHandle(opener) === null) return
        attemptRestore(opener)
      }, WINDOW_RESTORE_DELAY_MS)
    })
    return () => {
      subscription.remove()
      if (restoreTimer.current !== null) {
        clearTimeout(restoreTimer.current)
        restoreTimer.current = null
      }
    }
  }, [restoreFocusTo])

  const rootClassStyle = className ? hozoClasses(className, nonControlSlotFacts) : undefined
  const scrim = scrimClassName !== undefined || scrimStyle !== undefined
  // The compiler says so for a class list it can read. `@hozo/ui` hands its
  // own over at runtime, and a panel that is shorter for the keyboard has to
  // scroll to its buttons.
  const scrollY = hozoScrollY ?? SCROLLS_Y.test(className ?? '')
  const panel = (
    <PatternScrollContainer
      pointerEvents={scrim ? 'box-none' : undefined}
      enabled={scrollY}
      keyboardUp={keyboard.room > 0}
      style={[rootClassStyle, hozoAuthoredStyle(style)] as StyleProp<ViewStyle>}
      // A dialog is a container, not one combined accessibility element.
      // On iOS an accessible parent hides its descendant controls from AX.
      // Keep modal isolation without swallowing confirm/cancel buttons.
      accessible={false}
      accessibilityViewIsModal
      accessibilityRole="none"
      accessibilityLabel={accessibilityLabel}
      accessibilityLabelledBy={accessibilityLabelledBy}
      accessibilityHint={accessibilityHint}
      testID={testID}
    >
      {/* A caller's string here would be bare in a View, which React Native
          rejects; it takes the dialog's text classes instead (#1205). */}
      {hozoTextChildren(
        children,
        splitTextStyle([rootClassStyle, style] as StyleProp<ViewStyle>)[1],
      )}
    </PatternScrollContainer>
  )
  // A press beside the panel, under it in the stack so the panel's own
  // presses never reach it.
  const dismiss =
    closeOnBackdropPress || scrim ? (
      <Pressable
        onPress={closeOnBackdropPress ? onClose : undefined}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          StyleSheet.absoluteFill,
          hozoClasses(scrimClassName, nonControlSlotFacts),
          hozoAuthoredStyle(scrimStyle),
        ]}
      />
    ) : null
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      {/* The window is the Modal's now: what opens in it floats in its layer. */}
      <PortalProvider>
        {scrollY || hozoBackdropStyle || hozoBackdropBlur || dismiss ? (
          <View
            accessible={false}
            onLayout={keyboard.onLayout}
            style={[
              { flex: 1, justifyContent: 'center', alignItems: 'center' },
              hozoBackdropStyle,
              // A tall panel then fills what is left, up to the status bar.
              keyboard.room > 0
                ? { paddingTop: insets.top, paddingBottom: keyboard.room }
                : undefined,
            ]}
          >
            {/* With nothing behind the panel this holds it alone, as before. */}
            {hozoBackdropBlur || dismiss ? (
              <>
                {hozoBackdropBlur ? backdropBlur(hozoBackdropBlur) : null}
                {dismiss}
                {panel}
              </>
            ) : (
              panel
            )}
          </View>
        ) : (
          // The panel lays itself out in the whole window, less the keyboard.
          <View
            accessible={false}
            onLayout={keyboard.onLayout}
            style={{ flex: 1, paddingBottom: keyboard.room }}
          >
            {panel}
          </View>
        )}
      </PortalProvider>
    </Modal>
  )
}

/** The blur layer behind the panel, or nothing when the app installed no adapter. */
function backdropBlur(radius: number) {
  const Adapter = hozoBackdropFilterAdapter()
  if (!Adapter) return null
  return createElement(Adapter, {
    blurRadius: radius,
    pointerEvents: 'none',
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
    style: StyleSheet.absoluteFill,
  })
}

export { Dialog as HozoDialog, type DialogProps as HozoDialogProps }
