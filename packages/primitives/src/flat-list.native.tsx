import { createElement, type ReactElement, type Ref, useMemo } from 'react'
import * as ReactNative from 'react-native'

// Its own module rather than part of the index, because the index starts
// with `export * from ./foundation.native.tsx`, and Metro does not
// tree-shake: a compiled screen that renders one list used to carry every
// primitive with it. `@hozo/primitives/generated/flat-list` imports this.

export type HozoFlatListProps<T> = ReactNative.FlatListProps<T>
export type HozoFlatListHandle<T = unknown> = ReactNative.FlatList<T>

/**
 * What Android's accessibility framework calls a collection.
 *
 * `AccessibilityNodeInfo.setCollectionInfo`, which is how TalkBack knows a
 * scrolling view is a list of a certain length rather than a box with
 * things in it.
 *
 * Typed here, with the item below, because React Native does not type
 * either. The props are real -- `BaseViewConfig.android.js` registers
 * `accessibilityCollection` and `accessibilityCollectionItem` as native
 * props and `BaseViewManager` stores them as tags -- but they appear in no
 * `.d.ts` and in no documentation, so nothing that does not go looking for
 * them will find them. The tracking issue for the capability,
 * facebook/react-native#30977, is closed: the native half shipped and no
 * React Native component was ever wired to it.
 */
interface AndroidCollection {
  itemCount: number
  rowCount: number
  columnCount: number
  hierarchical: boolean
}

/**
 * Where a cell sits in that collection.
 *
 * Read twice, by different code. `ReactAccessibilityDelegate` turns the row
 * and column into the cell's own `CollectionItemInfo`.
 * `ReactScrollViewAccessibilityDelegate` reads `itemIndex` to say which
 * items are on screen, and reads it with `getInt`, which throws when the key
 * is missing. So `itemIndex` is not optional on a cell of a list that sets
 * `accessibilityCollection`: without it the app crashes.
 */
interface AndroidCollectionItem {
  itemIndex: number
  rowIndex: number
  columnIndex: number
  rowSpan: number
  columnSpan: number
  heading: boolean
}

/**
 * Android only, and that is not a preference.
 *
 * `BaseViewConfig.ios.js` registers neither prop and `React/Views` has no
 * implementation of either, so there is nothing on iOS to send them to.
 * VoiceOver is told how long a React Native list is by nothing at all --
 * which needs either a `UIAccessibilityContainer` shim in native code
 * (#353) or React Native to grow the prop.
 *
 * Read where it is used rather than once at module scope. A module-scope
 * read runs on import, so a `react-native` that does not expose `Platform`
 * -- the conformance stub, until this needed it -- fails to load the file
 * at all rather than answering one question wrongly.
 */
function isAndroid(): boolean {
  return ReactNative.Platform?.OS === 'android'
}

/**
 * Whether this React Native survives being told how long a list is.
 *
 * Up to 0.88, setting `accessibilityCollection` crashes the app (#512).
 * `ReactScrollViewAccessibilityDelegate` walks the content view's children
 * and casts each one's item tag with `as ReadableMap`, so a child without
 * one throws. Such children are always there: `VirtualizedList`'s own
 * windowing spacers, and a header, a footer or an empty component. 0.89.0 is
 * the first release with `as?` there (react/react-native#58660, #525).
 *
 * The version comes from the native side of the app, which is the side that
 * crashes. A build that reports none, or a nightly's `0.0.0`, is taken as
 * unsafe: the cost of being wrong that way is a missing announcement.
 */
function canDescribeCollection(): boolean {
  const version = ReactNative.Platform?.constants?.reactNativeVersion
  return version != null && (version.major > 0 || version.minor >= 89)
}

/**
 * A cell that says where it sits in the collection.
 *
 * `CellRendererComponent` is React Native's own extension point for this,
 * so the information goes on the view the list already wraps each item in
 * rather than on a second one nested inside it -- no extra level, and no
 * change to the layout.
 *
 * `collapsable: false` is what makes it say anything. React Native leaves
 * out a `View` that draws nothing, and these tags are not among the props it
 * looks at to decide, so a plain cell was flattened away and its position
 * with it. Kept, TalkBack says "Button, 41 of 60".
 *
 * The handlers are forwarded because `VirtualizedList` needs them: it
 * learns a cell's size from `onLayout` and follows focus with
 * `onFocusCapture`, and a cell renderer that swallowed either would break
 * the list to describe it.
 *
 * `index` counts rows, not items. With `numColumns` above one, `FlatList`
 * hands `VirtualizedList` one cell for each row of items, so the cell is a
 * whole row and spans every column.
 */
function collectionCell(columns: number) {
  return function HozoCollectionCell({
    children,
    index,
    onFocusCapture,
    onLayout,
    style,
  }: {
    children?: unknown
    index: number
    onFocusCapture?: (event: unknown) => void
    onLayout?: (event: unknown) => void
    style?: unknown
  }) {
    const item: AndroidCollectionItem = {
      itemIndex: index * columns,
      rowIndex: index,
      columnIndex: 0,
      rowSpan: 1,
      columnSpan: columns,
      heading: false,
    }
    return createElement(
      ReactNative.View as unknown as never,
      {
        style,
        onLayout,
        onFocusCapture,
        collapsable: false,
        accessibilityCollectionItem: item,
      } as never,
      children as never,
    )
  }
}

/**
 * React Native's `FlatList`, told how long it is.
 *
 * A windowed list has a length its accessibility tree does not: only the
 * rows near the viewport exist as views, so TalkBack counts those and
 * announces them. On the Web the answer is `aria-setsize`; here it is
 * `accessibilityCollection`, and neither is something an app should have to
 * write itself when the list already knows.
 */
export function HozoFlatList<T>(
  props: HozoFlatListProps<T> & { ref?: Ref<ReactNative.FlatList<T>> },
): ReactElement {
  const { data, numColumns, CellRendererComponent, ref: forwardedRef, ...rest } = props
  const columns = Math.max(1, Math.floor(numColumns ?? 1))

  // A component identity that only changes when the column count does. A
  // fresh one every render would remount every cell in the list.
  const cell = useMemo(() => collectionCell(columns), [columns])

  // Only with our own cells. The caller's renderer wins, since composing would
  // put one view inside another and hand the outer one the handlers the inner
  // one needs, and then the length goes unsaid with the positions: the
  // delegate that reads the length reads the tags on the cells too, or on
  // their first child, and crashes on one with no `itemIndex`. A caller's
  // renderer may put its own tags there, as a table's cells do.
  const count = data?.length ?? 0
  const collection: AndroidCollection | undefined =
    isAndroid() && !CellRendererComponent && canDescribeCollection()
      ? {
          itemCount: count,
          rowCount: Math.ceil(count / columns),
          columnCount: columns,
          hierarchical: false,
        }
      : undefined

  return createElement(
    ReactNative.FlatList as unknown as never,
    {
      ...rest,
      data,
      numColumns,
      ref: forwardedRef,
      ...(collection
        ? { accessibilityCollection: collection, CellRendererComponent: cell }
        : { CellRendererComponent }),
    } as never,
  )
}
