/**
 * Where toasts are drawn and how they are announced, on React Native
 * (#2657). The queue and its clocks are `toast-queue.ts`, shared with the Web.
 *
 * **Announcing**, as `Alert` does (#983): Android announces a change inside a
 * view marked `accessibilityLiveRegion`, so the list is one -- assertive when
 * the newest toast is `danger`. iOS has no live region, so a new toast's
 * message is handed to `announceForAccessibility`.
 *
 * **Stopping the clock.** There is no pointer to hover with, so the clock is
 * stopped for a person who needs more time in the ways the platform says so:
 *
 * - Android's accessibility timeout ("Time to take action") is a setting
 *   for exactly this, read through `getRecommendedTimeoutMillis`; a toast
 *   lasts at least that long.
 * - While a screen reader is on, a toast with an action stays until it is
 *   dismissed: moving a reader's focus to a button takes longer than any
 *   timeout, and an action that leaves first is one that cannot be used.
 *
 * Focus is never moved to a toast.
 */

import { Portal, useHozoMessage } from '@hozo/behaviors'
import { useHozoEnvironment } from '@hozo/engine/generated/environment'
import { hozoAuthoredStyle } from '@hozo/engine/generated/gap-styles'
import { useHozoProvidedSafeArea } from '@hozo/engine/generated/safe-area'
import { hozoClasses } from '@hozo/engine/project'
import { type ReactNode, useEffect, useRef } from 'react'
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
import { splitTextStyle } from './text-style.native.ts'
import { type HozoToast, useToastState } from './toast-queue.ts'

export interface HozoToastViewportProps {
  /** The list's name. "Notifications" unless given. */
  accessibilityLabel?: string
  /** The list: where it sits on the screen and how toasts stack. */
  className?: string
  /** Each toast. */
  toastClassName?: string
  /** Added to a `danger` toast after `toastClassName`. */
  dangerToastClassName?: string
  /** The message inside a toast. */
  messageClassName?: string
  /** The action button, when a toast has one. */
  actionClassName?: string
  /** The dismiss button on every toast. */
  dismissClassName?: string
  /** What the dismiss button shows. "×" unless given; it is named either way. */
  dismissIcon?: ReactNode
  /** After the class list, as every pattern's `*Style` prop is. */
  style?: StyleProp<ViewStyle>
}

const resolve = (...lists: (string | undefined)[]) => {
  const joined = lists.filter(Boolean).join(' ')
  return joined ? splitTextStyle(hozoClasses(joined)) : [{}, {}]
}

export function HozoToastViewport({
  accessibilityLabel,
  className,
  toastClassName,
  dangerToastClassName,
  messageClassName,
  actionClassName,
  dismissClassName,
  dismissIcon = '×',
  style,
}: HozoToastViewportProps) {
  const { visible, dismiss, pause, announcements, setMinimumDuration } = useToastState()
  const said = useRef<string | undefined>(undefined)
  const message = useHozoMessage()
  const reader = useHozoEnvironment('screen-reader')
  const label = message('hozo.toast.region', {}, accessibilityLabel)
  const insets = useHozoProvidedSafeArea()

  // iOS: each message not yet said, in order.
  useEffect(() => {
    if (Platform.OS !== 'ios') return
    const from = announcements.findIndex((item) => item.id === said.current) + 1
    for (const item of announcements.slice(from))
      AccessibilityInfo.announceForAccessibility(item.message)
    said.current = announcements.at(-1)?.id
  }, [announcements])

  // Android's "Time to take action": asked with 0, it answers the time the
  // person chose, which every toast then lasts at least.
  useEffect(() => {
    const recommend = AccessibilityInfo.getRecommendedTimeoutMillis
    if (Platform.OS !== 'android' || typeof recommend !== 'function') return
    let live = true
    recommend
      .call(AccessibilityInfo, 0)
      .then((ms: number) => {
        if (live) setMinimumDuration(ms)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [setMinimumDuration])

  // A toast with an action waits for a screen-reader user to reach it.
  const holding = reader && visible.some((toast) => toast.action)
  useEffect(() => {
    pause('reader', holding)
    return () => pause('reader', false)
  }, [holding, pause])

  if (visible.length === 0) return null
  const [box] = resolve(className)
  const look = [box, hozoAuthoredStyle(style)]
  // Pinned to an edge of the screen, it has to clear what the system draws
  // there. Which edge is the class list's, and the other margin does nothing.
  const pinned = StyleSheet.flatten(look as StyleProp<ViewStyle>)?.position === 'absolute'
  const newest = visible[visible.length - 1]
  // Through the app's portal when it has one: React Native has no `fixed`, so
  // drawn here the list could only reach the edges of the box it was put in.
  return (
    <Portal>
      <View
        accessibilityLabel={label}
        accessibilityLiveRegion={newest?.tone === 'danger' ? 'assertive' : 'polite'}
        style={[look, pinned && { marginTop: insets.top, marginBottom: insets.bottom }]}
      >
        {visible.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={() => dismiss(toast.id)}
            toastClassName={toastClassName}
            dangerToastClassName={dangerToastClassName}
            messageClassName={messageClassName}
            actionClassName={actionClassName}
            dismissClassName={dismissClassName}
            dismissIcon={dismissIcon}
            dismissLabel={message('hozo.toast.dismiss', { message: toast.message })}
          />
        ))}
      </View>
    </Portal>
  )
}

function ToastItem({
  toast,
  onDismiss,
  toastClassName,
  dangerToastClassName,
  messageClassName,
  actionClassName,
  dismissClassName,
  dismissIcon,
  dismissLabel,
}: {
  toast: HozoToast
  onDismiss: () => void
  toastClassName?: string
  dangerToastClassName?: string
  messageClassName?: string
  actionClassName?: string
  dismissClassName?: string
  dismissIcon: ReactNode
  dismissLabel: string
}) {
  const [box, text] = resolve(toastClassName, toast.tone === 'danger' ? dangerToastClassName : '')
  const [, messageText] = resolve(messageClassName)
  const [actionBox, actionText] = resolve(actionClassName)
  const [dismissBox, dismissText] = resolve(dismissClassName)
  return (
    <View style={box}>
      <Text style={[text, messageText]}>{toast.message}</Text>
      {toast.action ? (
        <Pressable
          accessibilityRole="button"
          style={actionBox}
          onPress={() => {
            toast.action?.onPress()
            onDismiss()
          }}
        >
          <Text style={[text, actionText]}>{toast.action.label}</Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dismissLabel}
        style={dismissBox}
        onPress={onDismiss}
      >
        <Text
          style={[text, dismissText]}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {dismissIcon}
        </Text>
      </Pressable>
    </View>
  )
}

export { HozoToastViewport as ToastViewport, type HozoToastViewportProps as ToastViewportProps }
