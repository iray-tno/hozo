import {
  HozoCollectionContext,
  hozoDescribesCollections,
} from '@hozo/engine/generated/native-collection'
import { createElement, type ReactElement, type Ref } from 'react'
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
 */
function HozoCollectionCell({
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
    itemIndex: index,
    rowIndex: index,
    columnIndex: 0,
    rowSpan: 1,
    columnSpan: 1,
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

/**
 * React Native's `FlatList`, told how long it is.
 *
 * A windowed list has a length its accessibility tree does not: only the
 * rows near the viewport exist as views, so TalkBack counts those and
 * announces them. On the Web the answer is `aria-setsize`; here it is
 * `accessibilityCollection`, and neither is something an app should have to
 * write itself when the list already knows.
 *
 * Android only, and that is not a preference. `BaseViewConfig.ios.js`
 * registers neither prop and `React/Views` has no implementation of either,
 * so there is nothing on iOS to send them to. VoiceOver is told how long a
 * React Native list is by nothing at all -- which needs either a
 * `UIAccessibilityContainer` shim in native code (#353) or React Native to
 * grow the prop.
 */
export function HozoFlatList<T>(
  props: HozoFlatListProps<T> & { ref?: Ref<ReactNative.FlatList<T>> },
): ReactElement {
  const { data, numColumns, CellRendererComponent, ref: forwardedRef, ...rest } = props

  // Only with our own cells. The caller's renderer wins, since composing would
  // put one view inside another and hand the outer one the handlers the inner
  // one needs, and then the length goes unsaid with the positions: the
  // delegate that reads the length reads the tags on the cells too, or on
  // their first child, and crashes on one with no `itemIndex`. A caller's
  // renderer may put its own tags there, as a table's cells do.
  const count = data?.length ?? 0
  const collection: AndroidCollection | undefined =
    !CellRendererComponent && hozoDescribesCollections()
      ? { itemCount: count, rowCount: count, columnCount: 1, hierarchical: false }
      : undefined
  // One column whatever `numColumns` is, and then no positions. A cell is a
  // whole row of items there, and nothing else wraps an item on its own.
  // Described as the grid it is, TalkBack said "11 of 2" on the twenty-first
  // of sixty items, and "30 items" for the list.
  const positions = collection && (numColumns ?? 1) <= 1

  const list = createElement(
    ReactNative.FlatList as unknown as never,
    {
      ...rest,
      data,
      numColumns,
      ref: forwardedRef,
      ...(collection ? { accessibilityCollection: collection } : undefined),
      CellRendererComponent: positions ? HozoCollectionCell : CellRendererComponent,
    } as never,
  )
  // Around the whole list, so that the header, the footer and the empty
  // component hear it too: TalkBack counts those against the list as well.
  return collection
    ? createElement(HozoCollectionContext.Provider, { value: true }, list)
    : (list as ReactElement)
}
