// The shapes both platforms share. They follow `@maplibre/maplibre-react-native`
// 11, which itself follows `maplibre-gl` and react-map-gl, so the Native half
// passes most of them through unchanged.
//
// One difference: callbacks receive the payload itself, not a React Native
// `NativeSyntheticEvent` around it. The Web half has no such wrapper to give,
// and one shape on both platforms is the point of this package.

import type { Feature, GeoJSON } from 'geojson'
import type { ReactNode } from 'react'

export type LngLat = [longitude: number, latitude: number]
export type LngLatBounds = [west: number, south: number, east: number, north: number]
export type PixelPoint = [x: number, y: number]

export type ViewPadding = {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export type Anchor =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'

export type PressEvent = { lngLat: LngLat; point: PixelPoint }
export type PressEventWithFeatures = PressEvent & { features: Feature[] }

export type ViewState = {
  center: LngLat
  zoom: number
  bearing: number
  pitch: number
  bounds: LngLatBounds
}

export type ViewStateChangeEvent = ViewState & {
  animated: boolean
  /** The user moved the map, rather than the app. */
  userInteraction: boolean
}

export type CameraOptions = {
  zoom?: number
  bearing?: number
  pitch?: number
  padding?: ViewPadding
}

export type CameraEasing = undefined | 'linear' | 'ease' | 'fly'

export type CameraAnimationOptions = {
  /** Milliseconds. */
  duration?: number
  easing?: CameraEasing
}

export type CameraStop =
  | (CameraOptions & CameraAnimationOptions & { center?: never; bounds?: never })
  | (CameraOptions & CameraAnimationOptions & { center: LngLat; bounds?: never })
  | (CameraOptions & CameraAnimationOptions & { bounds: LngLatBounds; center?: never })

export type InitialViewState =
  | (CameraOptions & { center?: never; bounds?: never })
  | (CameraOptions & { center: LngLat; bounds?: never })
  | (CameraOptions & { bounds: LngLatBounds; center?: never })

export type CameraRef = {
  jumpTo(options: { center: LngLat } & CameraOptions): void
  easeTo(options: { center: LngLat } & CameraOptions & CameraAnimationOptions): void
  flyTo(options: { center: LngLat } & CameraOptions & CameraAnimationOptions): void
  fitBounds(bounds: LngLatBounds, options?: CameraOptions & CameraAnimationOptions): void
  zoomTo(zoom: number, options?: CameraOptions & CameraAnimationOptions): void
  setStop(stop: CameraStop): Promise<void>
}

export type CameraProps = Partial<CameraStop> & {
  initialViewState?: InitialViewState
  minZoom?: number
  maxZoom?: number
  maxBounds?: LngLatBounds
}

export type QueryRenderedFeaturesOptions = {
  /** Only features drawn by these layers. */
  layers?: string[]
  filter?: import('@maplibre/maplibre-gl-style-spec').FilterSpecification
}

export type MapRef = {
  getCenter(): Promise<LngLat>
  getZoom(): Promise<number>
  getBearing(): Promise<number>
  getPitch(): Promise<number>
  getBounds(): Promise<LngLatBounds>
  getViewState(): Promise<ViewState>
  project(lngLat: LngLat): Promise<PixelPoint>
  unproject(point: PixelPoint): Promise<LngLat>
  queryRenderedFeatures(
    at?: PixelPoint | [PixelPoint, PixelPoint],
    options?: QueryRenderedFeaturesOptions,
  ): Promise<Feature[]>
}

/** What both platforms' `Map` takes, besides its container style. */
/**
 * A rule for the map's requests (style, tiles, glyphs, sprites). `match`,
 * when given, limits the rule to URLs it is found in. Patterns take no
 * JavaScript flags: MapLibre Native compiles them, so write `(?i)` inline.
 */
export type RequestTransform =
  | {
      type: 'url'
      match?: RegExp | string
      /** Every match is replaced. `$1`, `$2` in `replace` refer to its groups. */
      find: RegExp | string
      replace: string
    }
  | { type: 'searchParam'; match?: RegExp | string; name: string; value: string }
  | { type: 'header'; match?: RegExp | string; name: string; value: string }

export type BaseMapProps = {
  /** A style URL, or a style object. */
  mapStyle: string | import('@maplibre/maplibre-gl-style-spec').StyleSpecification
  /**
   * What the map shows, for a screen reader: "Bike stations near the
   * office", not "Map". Required, as a chart's is.
   */
  accessibilityLabel: string
  /**
   * A name for the list of labelled markers and features a screen reader
   * walks: "Stations". Without one the list is unnamed.
   */
  accessibilityListLabel?: string
  /**
   * Rewrites the URLs the map requests, and adds query parameters and
   * headers: an API key, a bearer token, a proxy. URL rewrites apply in
   * order, then query parameters, then headers. On Native the binding holds
   * one set of rules for the whole app, so while this map is mounted they
   * apply to every map.
   */
  requestTransforms?: readonly RequestTransform[]
  dragPan?: boolean
  touchZoom?: boolean
  doubleTapZoom?: boolean
  touchRotate?: boolean
  touchPitch?: boolean
  attribution?: boolean
  onPress?: (event: PressEvent) => void
  onLongPress?: (event: PressEvent) => void
  onRegionWillChange?: (event: ViewStateChangeEvent) => void
  onRegionIsChanging?: (event: ViewStateChangeEvent) => void
  onRegionDidChange?: (event: ViewStateChangeEvent) => void
  onDidFinishLoadingMap?: () => void
  onDidFailLoadingMap?: () => void
  testID?: string
}

export type PressableSourceProps = {
  /** Called with the features of this source's layers under the press. */
  onPress?: (event: PressEventWithFeatures) => void
  /** Extra hit area around the press, in pixels. */
  hitbox?: ViewPadding
}

export type GeoJSONSourceProps = PressableSourceProps & {
  id?: string
  /** A URL, or GeoJSON. */
  data: string | GeoJSON
  /**
   * Names a feature for the map's screen-reader list. Each feature named
   * here gets an entry, and with `onPress` activating it is a press on that
   * feature. Only features in `data` itself are listed, not a URL's.
   */
  featureLabel?: (feature: Feature) => string | null | undefined
  cluster?: boolean
  clusterRadius?: number
  clusterMinPoints?: number
  clusterMaxZoom?: number
  clusterProperties?: import('@maplibre/maplibre-gl-style-spec').GeoJSONSourceSpecification['clusterProperties']
  maxzoom?: number
  buffer?: number
  tolerance?: number
  lineMetrics?: boolean
}

export type TileSourceProps = PressableSourceProps & {
  id?: string
  /** A TileJSON URL. Give this or `tiles`. */
  url?: string
  tiles?: string[]
  minzoom?: number
  maxzoom?: number
  bounds?: LngLatBounds
  attribution?: string
  scheme?: 'xyz' | 'tms'
}

export type VectorSourceProps = TileSourceProps
export type RasterSourceProps = TileSourceProps & { tileSize?: number }
export type RasterDEMSourceProps = TileSourceProps & {
  tileSize?: number
  encoding?: 'terrarium' | 'mapbox' | 'custom'
}

export type ImageSourceProps = {
  id?: string
  url: string
  /** Top left, top right, bottom right, bottom left. */
  coordinates: [LngLat, LngLat, LngLat, LngLat]
}

export type MarkerProps = {
  id?: string
  /**
   * Adds the marker to the map's screen-reader list, where activating it
   * is a press. On Android this is the only way a screen reader reaches a
   * marker: the binding's marker views are not in the accessibility tree.
   */
  accessibilityLabel?: string
  lngLat: LngLat
  anchor?: Anchor
  offset?: PixelPoint
  onPress?: (event: { id: string; lngLat: LngLat }) => void
}

/**
 * Content the app draws at a point on the map, such as the details of a
 * pressed station. Unlike a `Marker` on Android, its content takes touches
 * and is reached by a screen reader. It has no frame of its own: the app
 * draws the box, and closes it by not rendering it.
 */
export type PopupProps = {
  lngLat: LngLat
  /** The part of the content placed at `lngLat`. Defaults to `bottom`, above the point. */
  anchor?: Anchor
  /** Pixels to move the content by after anchoring, `[right, down]`. */
  offset?: PixelPoint
  children: ReactNode
}

/** Where the device is, as `UserLocation` reports it. */
export type UserPosition = {
  lngLat: LngLat
  /** Radius of uncertainty, in metres. */
  accuracy?: number
  /** Direction of travel, in degrees clockwise from north. */
  heading?: number
  /** When the position was taken, in milliseconds since the epoch. */
  timestamp: number
}

/**
 * The device's position, drawn as a dot. Asking for permission is the
 * app's: mount this once it has been granted.
 */
export type UserLocationProps = {
  /** Draws a circle for the position's accuracy around the dot. */
  accuracy?: boolean
  /** Draws the direction of travel. Native only; Web draws no heading. */
  heading?: boolean
  /** Ignore moves shorter than this, in metres. */
  minDisplacement?: number
  /** Called with each position. */
  onUpdate?: (position: UserPosition) => void
  onPress?: () => void
  /**
   * Adds the position to the map's screen-reader list, where activating it
   * is a press: "Your location".
   */
  accessibilityLabel?: string
}

/**
 * Icons for symbol layers, by the name `icon-image` uses. A value is a URL,
 * or `{ source, sdf }` for an icon the style recolours (`icon-color`).
 */
export type ImagesProps = {
  images: Record<string, string | { source: string; sdf?: boolean }>
  /** A layer asked for an icon by a name that is not registered. */
  onImageMissing?: (event: { image: string }) => void
}

type OptionalId<T> = T extends { id: string } ? Omit<T, 'id'> & { id?: string } : T
type OptionalSource<T> = T extends { source: string } ? Omit<T, 'source'> & { source?: string } : T

/**
 * A style layer, written as the style spec writes one. Inside a source
 * component, `source` defaults to that source.
 */
export type LayerProps = OptionalSource<
  OptionalId<import('@maplibre/maplibre-gl-style-spec').LayerSpecification>
> & {
  /** Insert below this layer. */
  beforeId?: string
}
