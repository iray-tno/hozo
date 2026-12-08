// The Native half: `@maplibre/maplibre-react-native` 11, whose props these
// components share. What is added here is what makes the two platforms one
// API: callbacks get the payload rather than a `NativeSyntheticEvent`, a
// required `accessibilityLabel`, and a development warning for style that
// MapLibre Native will not draw.

import { hozoClasses } from '@hozo/engine/project'
import {
  Camera as BindingCamera,
  GeoJSONSource as BindingGeoJSONSource,
  ImageSource as BindingImageSource,
  Images as BindingImages,
  Layer as BindingLayer,
  Map as BindingMap,
  type MapRef as BindingMapRef,
  Marker as BindingMarker,
  RasterDEMSource as BindingRasterDEMSource,
  RasterSource as BindingRasterSource,
  VectorSource as BindingVectorSource,
} from '@maplibre/maplibre-react-native'
import type { Feature } from 'geojson'
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import { describeNativeStyleGap, findNativeStyleGaps } from '../native-style-gaps.js'
import type {
  BaseMapProps,
  CameraProps,
  CameraRef,
  GeoJSONSourceProps,
  ImageSourceProps,
  ImagesProps,
  LayerProps,
  MapRef,
  MarkerProps,
  PressableSourceProps,
  PressEvent,
  RasterDEMSourceProps,
  RasterSourceProps,
  VectorSourceProps,
} from '../types.js'

type Wrapped<T> = { nativeEvent: T }

/**
 * MapLibre Native, like maplibre-gl, returns a feature once per tile it is
 * drawn in: on an Android emulator one polygon came back four times. The
 * Web half keeps one entry per feature, so this half does too.
 */
function uniqueFeatures(features: Feature[]): Feature[] {
  const seen = new Set<string>()
  return features.filter((feature) => {
    const key =
      feature.id !== undefined
        ? JSON.stringify(['id', feature.id])
        : JSON.stringify([feature.properties, feature.geometry])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function pressOf(event: Wrapped<PressEvent>): PressEvent {
  const { lngLat, point } = event.nativeEvent
  return { lngLat, point }
}

export type MapProps = BaseMapProps & {
  /** Resolved through the project's class map, as on every Native Hozo component. */
  className?: string
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  ref?: Ref<MapRef>
}

function MapView({
  ref,
  onPress,
  onLongPress,
  onRegionWillChange,
  onRegionIsChanging,
  onRegionDidChange,
  onDidFinishLoadingMap,
  onDidFailLoadingMap,
  children,
  className,
  style,
  ...props
}: MapProps) {
  const inner = useRef<BindingMapRef>(null)
  useImperativeHandle(ref, (): MapRef => {
    const map = () => {
      if (!inner.current) throw new Error('@hozo/maps: the map has not mounted yet.')
      return inner.current
    }
    return {
      getCenter: () => map().getCenter(),
      getZoom: () => map().getZoom(),
      getBearing: () => map().getBearing(),
      getPitch: () => map().getPitch(),
      getBounds: () => map().getBounds(),
      getViewState: () => map().getViewState(),
      project: (lngLat) => map().project(lngLat),
      unproject: (point) => map().unproject(point),
      queryRenderedFeatures: async (at, options) => {
        const features =
          at === undefined
            ? await map().queryRenderedFeatures(options)
            : Array.isArray(at[0])
              ? await map().queryRenderedFeatures(
                  at as [[number, number], [number, number]],
                  options,
                )
              : await map().queryRenderedFeatures(at as [number, number], options)
        return uniqueFeatures(features)
      },
    }
  }, [])
  const region = (callback: BaseMapProps['onRegionDidChange']) =>
    callback && ((event: Wrapped<Parameters<typeof callback>[0]>) => callback(event.nativeEvent))
  return (
    <BindingMap
      ref={inner}
      {...props}
      style={className ? [hozoClasses(className), style] : style}
      onPress={onPress && ((event: Wrapped<PressEvent>) => onPress(pressOf(event)))}
      onLongPress={onLongPress && ((event: Wrapped<PressEvent>) => onLongPress(pressOf(event)))}
      onRegionWillChange={region(onRegionWillChange)}
      onRegionIsChanging={region(onRegionIsChanging)}
      onRegionDidChange={region(onRegionDidChange)}
      onDidFinishLoadingMap={onDidFinishLoadingMap && (() => onDidFinishLoadingMap())}
      onDidFailLoadingMap={onDidFailLoadingMap && (() => onDidFailLoadingMap())}
    >
      {children}
    </BindingMap>
  )
}

// `Map`, as the binding names it, without shadowing the global here.
export { MapView as Map }

export function Camera(props: CameraProps & { ref?: Ref<CameraRef> }) {
  return <BindingCamera {...(props as ComponentProps<typeof BindingCamera>)} />
}

function sourcePress(onPress: PressableSourceProps['onPress']) {
  return (
    onPress &&
    ((event: Wrapped<Parameters<NonNullable<PressableSourceProps['onPress']>>[0]>) => {
      const { lngLat, point, features } = event.nativeEvent
      onPress({ lngLat, point, features: uniqueFeatures(features) })
    })
  )
}

export function GeoJSONSource({
  onPress,
  ...props
}: GeoJSONSourceProps & { children?: ReactNode }) {
  return <BindingGeoJSONSource {...props} onPress={sourcePress(onPress)} />
}

export function VectorSource({ onPress, ...props }: VectorSourceProps & { children?: ReactNode }) {
  return <BindingVectorSource {...props} onPress={sourcePress(onPress)} />
}

export function RasterSource({ onPress, ...props }: RasterSourceProps & { children?: ReactNode }) {
  return (
    <BindingRasterSource
      {...(props as ComponentProps<typeof BindingRasterSource>)}
      onPress={sourcePress(onPress)}
    />
  )
}

export function RasterDEMSource({
  onPress,
  ...props
}: RasterDEMSourceProps & { children?: ReactNode }) {
  return (
    <BindingRasterDEMSource
      {...(props as ComponentProps<typeof BindingRasterDEMSource>)}
      onPress={sourcePress(onPress)}
    />
  )
}

export function ImageSource(props: ImageSourceProps & { children?: ReactNode }) {
  return <BindingImageSource {...(props as ComponentProps<typeof BindingImageSource>)} />
}

const warned = new Set<string>()

/**
 * A style layer. In development, anything in it that MapLibre Native does
 * not draw is reported once, with the engine version and where upstream
 * tracks it.
 */
export function Layer(props: LayerProps) {
  const layer = props as {
    id?: string
    type: string
    paint?: Record<string, unknown>
    layout?: Record<string, unknown>
    filter?: unknown
  }
  const key = JSON.stringify([layer.type, layer.paint, layer.layout, layer.filter])
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the layer's style.
  useEffect(() => {
    if ((globalThis as { __DEV__?: boolean }).__DEV__ === false) return
    const id = layer.id ?? layer.type
    for (const gap of findNativeStyleGaps(layer)) {
      const message = describeNativeStyleGap(id, gap)
      if (warned.has(message)) continue
      warned.add(message)
      console.warn(`@hozo/maps: ${message}`)
    }
  }, [key])
  return <BindingLayer {...(props as ComponentProps<typeof BindingLayer>)} />
}

export function Marker({ onPress, children, ...props }: MarkerProps & { children: ReactElement }) {
  return (
    <BindingMarker
      {...props}
      onPress={
        onPress &&
        ((event: Wrapped<{ id: string; lngLat: [number, number] }>) => {
          const { id, lngLat } = event.nativeEvent
          onPress({ id, lngLat })
        })
      }
    >
      {children}
    </BindingMarker>
  )
}

export function Images({ images, onImageMissing }: ImagesProps) {
  const entries = Object.fromEntries(
    Object.entries(images).map(([name, value]) => [
      name,
      typeof value === 'string' ? value : { source: { uri: value.source }, sdf: value.sdf },
    ]),
  )
  return (
    <BindingImages
      images={entries}
      onImageMissing={
        onImageMissing && ((event: Wrapped<{ image: string }>) => onImageMissing(event.nativeEvent))
      }
    />
  )
}
