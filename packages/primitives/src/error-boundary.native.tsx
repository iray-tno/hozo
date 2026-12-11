// The Native half of ErrorBoundary: its bare fallback is React Native's own
// View, Text and Pressable with inline styles -- not Hozo's, and nothing else
// from Hozo (decision 017).

import { useEffect } from 'react'
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native'
import {
  type BareFallbackProps,
  createErrorBoundary,
  describeError,
} from './error-boundary-base.tsx'

export {
  defaultErrorBoundaryLabels,
  describeError,
  type ErrorBoundaryLabels,
  type ErrorBoundaryProps,
  type FallbackProps,
} from './error-boundary-base.tsx'

const styles = StyleSheet.create({
  // No flexGrow: a boundary may wrap one card, and its fallback has to fit
  // where that was rather than take the screen.
  box: { padding: 24 },
  title: { marginBottom: 8, fontSize: 20, fontWeight: '600' },
  message: { fontSize: 16 },
  stack: { marginTop: 16, maxHeight: 240 },
  stackText: { fontFamily: 'monospace', fontSize: 12 },
  action: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    marginTop: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 8,
  },
  actionText: { fontSize: 16 },
})

// The system's scheme, not Hozo's theme: the theme is one of the things that
// may have failed.
const light = { background: '#ffffff', text: '#111111', subtle: '#444444' }
const dark = { background: '#111111', text: '#eeeeee', subtle: '#bbbbbb' }

/**
 * Announces itself when it appears: a screen reader's focus stays where it
 * was, and the content it was on has gone. There is no Reload: a production
 * app cannot reload itself, and `DevSettings.reload` is development-only.
 */
export function BareFallback({ error, reset, labels, details }: BareFallbackProps) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${labels.title}. ${labels.message}`)
  }, [labels.title, labels.message])
  const colors = useColorScheme() === 'dark' ? dark : light
  const text = { color: colors.text }
  const described = details ? describeError(error) : undefined
  return (
    <View accessibilityRole="alert" style={[styles.box, { backgroundColor: colors.background }]}>
      <Text accessibilityRole="header" style={[styles.title, text]}>
        {labels.title}
      </Text>
      <Text style={[styles.message, text]}>{labels.message}</Text>
      {described ? (
        <ScrollView style={styles.stack} accessibilityLabel={labels.details}>
          <Text selectable style={[styles.stackText, { color: colors.subtle }]}>
            {described.stack ?? described.message}
          </Text>
        </ScrollView>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={reset}
        style={[styles.action, { borderColor: colors.text }]}
      >
        <Text style={[styles.actionText, text]}>{labels.retry}</Text>
      </Pressable>
    </View>
  )
}

const development = () => (globalThis as { __DEV__?: boolean }).__DEV__ === true

/**
 * Catches a render error below it and shows a fallback instead of a blank
 * screen. The last fallback is built from React Native alone, so it survives
 * a failure in Hozo itself (decision 017). It does not catch errors in event
 * handlers, async code or module evaluation.
 */
export const ErrorBoundary = createErrorBoundary(BareFallback, development)
