// The Native components land in the next layer of RFC 022. Until then the
// Native entry has the shared types and the style check, listed rather than
// re-exported with `export *`, so each entry says what it publishes.
export type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  LightSpecification,
  SourceSpecification,
  StyleSpecification,
} from '@maplibre/maplibre-gl-style-spec'
export {
  describeNativeStyleGap,
  findNativeStyleGaps,
  type NativeGapReason,
  type NativePropertyGap,
  type NativeStyleGap,
  type NativeStyleSupport,
  nativeStyleSupport,
  type StyleLayerLike,
} from './native-style-gaps.js'
export type * from './types.js'
