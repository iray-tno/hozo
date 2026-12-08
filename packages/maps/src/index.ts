// The style vocabulary is MapLibre's own, re-exported so an app writes one
// set of types for Web and Native. The version is the one `maplibre-gl`
// uses; what Native does not draw of it is in `findNativeStyleGaps`.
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
