// The Native entry: the same names as the Web entry, drawn by
// `@maplibre/maplibre-react-native`. Listed rather than re-exported with
// `export *`, so each entry says what it publishes.
export type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  LightSpecification,
  SourceSpecification,
  StyleSpecification,
} from '@maplibre/maplibre-gl-style-spec'
export {
  Camera,
  GeoJSONSource,
  ImageSource,
  Images,
  Layer,
  Map,
  type MapProps,
  Marker,
  RasterDEMSource,
  RasterSource,
  UserLocation,
  VectorSource,
} from './native/components.js'
export { Popup } from './native/popup.js'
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
