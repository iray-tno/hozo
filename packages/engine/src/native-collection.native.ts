// Whether a screen reader is already counting items around an element, on
// Android.
//
// TalkBack reads an element's `accessibilityCollectionItem` against the
// nearest collection above it, whoever put that there. A table cell's row and
// column, inside a `FlatList` that says how long it is, came out as "Coffee,
// 1 of 60": the cell's row, counted as one of the list's items. So the list
// tells what is inside it, and a cell that belongs to something else says
// nothing about its place.

import { createContext } from 'react'
import * as ReactNative from 'react-native'

/** True inside a scroll area that sets `accessibilityCollection`. */
export const HozoCollectionContext = createContext(false)

/**
 * Whether this platform can be told how many items a scroll area holds, and
 * survives it.
 *
 * Android only: iOS registers no such prop. And up to 0.88, setting
 * `accessibilityCollection` crashes the app (#512).
 * `ReactScrollViewAccessibilityDelegate` walks the content view's children
 * and casts each one's item tag with `as ReadableMap`, so a child without
 * one throws. Such children are always there: `VirtualizedList`'s own
 * windowing spacers, and a header, a footer or an empty component. 0.89.0 is
 * the first release with `as?` there (react/react-native#58660, #525).
 *
 * The version comes from the native side of the app, which is the side that
 * crashes. A build that reports none, or a nightly's `0.0.0`, is taken as
 * unsafe: the cost of being wrong that way is a missing announcement.
 *
 * Read where it is used rather than once at module scope. A module-scope
 * read runs on import, so a `react-native` that does not expose `Platform`
 * fails to load the file at all rather than answering one question wrongly.
 */
export function hozoDescribesCollections(): boolean {
  const platform = ReactNative.Platform
  if (platform?.OS !== 'android') return false
  const version = platform.constants?.reactNativeVersion
  return version != null && (version.major > 0 || version.minor >= 89)
}
