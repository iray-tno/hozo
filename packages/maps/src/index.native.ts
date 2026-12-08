// The two entries diverge once the map components land. Until then the
// Native entry exposes the same types and checks, listed rather than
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
