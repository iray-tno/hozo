import { hozoClasses } from '@hozo/engine/project'
import { createElement, type JSXElementConstructor } from 'react'
import {
  Linking,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
import type { HozoWebMessage, HozoWebViewProps as WebProps } from './webview.tsx'

export type { HozoWebMessage }

export interface HozoWebViewProps extends Omit<WebProps, 'style' | 'referrerPolicy'> {
  style?: StyleProp<ViewStyle>
  referrerPolicy?: string
}

type WebViewComponent = JSXElementConstructor<Record<string, unknown>>

/**
 * `react-native-webview`, resolved once (#353's seam).
 *
 * A WebView is native code, which Hozo does not ship. So this uses the one
 * the application has installed -- a `require` Metro treats as optional
 * inside `try` -- and without it the content is still reachable: a link that
 * opens the address in the browser, rather than an empty box. A future
 * `@hozo/native` would be one more candidate here.
 */
function resolveWebView(): WebViewComponent | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('react-native-webview') as {
      WebView?: WebViewComponent
      default?: WebViewComponent
    }
    return module.WebView ?? module.default ?? null
  } catch {
    return null
  }
}

/** What gives a box a height of its own, or its share of the parent's. */
const SIZES = ['height', 'minHeight', 'aspectRatio', 'flex', 'flexGrow', 'flexBasis'] as const

let resolved: WebViewComponent | null | undefined
let warned = false

/** A message's data: the string a page posted, parsed when it is JSON. */
function parse(data: unknown): unknown {
  if (typeof data !== 'string') return data
  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}

/**
 * Web content inside the application, on React Native: `react-native-webview`
 * named for a reader by `title`, the way the Web half's frame is. Its
 * messages arrive parsed from JSON where they can be, so the same handler
 * reads a page posting `JSON.stringify({ paid: true })` on both platforms.
 *
 * `className` and `style` go to a box around the view, which fills it. The
 * package puts its own `flex: 1` box around the view and gives `style` only
 * to what is inside, so a height there left the outer box with none in a
 * parent sized by its content. With no size given, it fills its parent.
 */
export function HozoWebView({
  src,
  srcDoc,
  title,
  onMessage,
  onLoad,
  onError,
  className,
  style,
  testID,
}: HozoWebViewProps) {
  if (resolved === undefined) resolved = resolveWebView()
  const WebView = resolved
  const box = [hozoClasses(className), style]
  if (!WebView) {
    if (!warned) {
      warned = true
      console.warn(
        '[hozo] WebView needs `react-native-webview`, which is not installed; the address is offered ' +
          'as a link to the browser instead. Hozo ships no native code, and a web view is native code.',
      )
    }
    return (
      <View style={box} testID={testID}>
        {src ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={title}
            onPress={() => void Linking.openURL(src)}
          >
            <Text>{title}</Text>
          </Pressable>
        ) : null}
      </View>
    )
  }
  // The package draws its own white behind the page unless it is told another.
  const { backgroundColor, ...given } = StyleSheet.flatten(box) ?? {}
  const sized = SIZES.some((name) => given[name] !== undefined)
  return (
    <View style={[!sized && { flex: 1 }, box, { overflow: 'hidden' }]}>
      {createElement(WebView, {
        source: srcDoc !== undefined ? { html: srcDoc } : { uri: src },
        accessibilityLabel: title,
        style: backgroundColor === undefined ? undefined : { backgroundColor },
        testID,
        onLoad,
        onError,
        onMessage: onMessage
          ? (event: { nativeEvent: { data: unknown } }) =>
              onMessage({ data: parse(event.nativeEvent.data) })
          : undefined,
      })}
    </View>
  )
}

export { HozoWebView as WebView }
