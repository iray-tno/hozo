import * as ReactNative from 'react-native'

import { HozoFlatList } from './flat-list.native.tsx'

export { type HozoDataProps, hozoDataProps } from './data-props.ts'
export {
  defaultErrorBoundaryLabels,
  describeError,
  ErrorBoundary,
  type ErrorBoundaryLabels,
  type ErrorBoundaryProps,
  type FallbackProps,
} from './error-boundary.native.tsx'
export * from './foundation.native.tsx'

export type { HozoFlatListLayout, HozoFlatListRenderInfo, HozoScrollEvent } from './index.ts'

export type HozoScrollViewProps = ReactNative.ScrollViewProps
export type HozoRefreshControlProps = ReactNative.RefreshControlProps

export const HozoScrollView = ReactNative.ScrollView
export const HozoRefreshControl = ReactNative.RefreshControl

export {
  HozoFlatList,
  type HozoFlatListHandle,
  type HozoFlatListProps,
} from './flat-list.native.tsx'

export type { HozoFlatListRenderInfo as FlatListRenderInfo } from './index.ts'
export {
  HozoFlatList as FlatList,
  HozoRefreshControl as RefreshControl,
  HozoScrollView as ScrollView,
}
export type FlatListProps<T> = import('./flat-list.native.tsx').HozoFlatListProps<T>
export type ScrollViewProps = HozoScrollViewProps
export type RefreshControlProps = HozoRefreshControlProps

export { Presence, type PresenceProps } from './presence.native.tsx'
