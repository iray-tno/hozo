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
  UserLocation as BindingUserLocation,
  VectorSource as BindingVectorSource,
  ViewAnnotation as BindingViewAnnotation,
  TransformRequestManager,
  useCurrentPosition,
} from '@maplibre/maplibre-react-native'
import type { Feature } from 'geojson'
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { Platform, type StyleProp, Text, View, type ViewStyle } from 'react-native'
import {
  AccessibleEntriesContext,
  type AccessibleEntry,
  useAccessibleEntries,
  useAccessibleGroup,
  useFeatureEntries,
} from '../accessible-entries.js'
import { describeNativeStyleGap, findNativeStyleGaps } from '../native-style-gaps.js'
import { checkRequestTransforms, patternSource } from '../request-transforms.js'
import type {
  BaseMapProps,
  CameraProps,
  CameraRef,
  GeoJSONSourceProps,
  ImageSourceProps,
  ImagesProps,
  LayerProps,
  LngLat,
  MapRef,
  MarkerProps,
  PressableSourceProps,
  PressEvent,
  RasterDEMSourceProps,
  RasterSourceProps,
  RequestTransform,
  UserLocationProps,
  UserPosition,
  VectorSourceProps,
} from '../types.js'
import { createPopupStore, PopupContext, PopupHost } from './popup.js'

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

/**
 * Registers `rules` with the binding while mounted. The binding keeps one
 * set of rules for the app, applied in the order they were added, so a change
 * removes this map's rules and adds them all again, in the new order.
 */
function useRequestTransforms(rules: readonly RequestTransform[] | undefined) {
  checkRequestTransforms(rules)
  const owner = useId()
  const key = JSON.stringify(
    (rules ?? []).map((rule) => ({
      ...rule,
      match: patternSource(rule.match),
      ...(rule.type === 'url' ? { find: patternSource(rule.find) } : {}),
    })),
  )
  // A layout effect, so the rules are in place before the map's first request.
  useLayoutEffect(() => {
    const added = (JSON.parse(key) as RequestTransform[]).map((rule, index) => {
      const id = `hozo${owner}${index}`
      const match = rule.match as string | undefined
      if (rule.type === 'url') {
        TransformRequestManager.addUrlTransform({
          id,
          match,
          find: rule.find,
          replace: rule.replace,
        })
      } else if (rule.type === 'searchParam') {
        TransformRequestManager.addUrlSearchParam({ id, match, name: rule.name, value: rule.value })
      } else {
        TransformRequestManager.addHeader({ id, match, name: rule.name, value: rule.value })
      }
      return [rule.type, id] as const
    })
    return () => {
      for (const [type, id] of added) {
        if (type === 'url') TransformRequestManager.removeUrlTransform(id)
        else if (type === 'searchParam') TransformRequestManager.removeUrlSearchParam(id)
        else TransformRequestManager.removeHeader(id)
      }
    }
  }, [owner, key])
}

/**
 * MapLibre's Android view hides itself, markers included, under a flat colour
 * until the third frame it draws after its style has loaded. It draws only when
 * something changes, so a map with nothing left to fetch can stop at two and
 * stay hidden until someone moves it (#3215).
 *
 * So once it has loaded, an invisible layer is replaced after each frame, which
 * asks for the next one, until three have been drawn. Then it is gone.
 */
const FRAMES_TO_UNCOVER = 3

function useUncovered() {
  // Frames drawn since the map loaded; none are counted before.
  const [frames, setFrames] = useState<number>()
  const covered = frames !== undefined && frames < FRAMES_TO_UNCOVER
  const drawn = () => setFrames((count) => (count !== undefined ? count + 1 : count))
  return {
    loaded: () => {
      if (Platform.OS === 'android') setFrames((count) => count ?? 0)
    },
    // Heard only while they are needed: a moving map draws one after another.
    frameProps: covered
      ? { onDidFinishRenderingFrame: drawn, onDidFinishRenderingFrameFully: drawn }
      : undefined,
    layer: covered && (
      <BindingLayer
        key={frames}
        id={`hozo-uncover-${frames}`}
        type="background"
        paint={{ 'background-opacity': 0 }}
      />
    ),
  }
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
  accessibilityListLabel,
  requestTransforms,
  ...props
}: MapProps) {
  useRequestTransforms(requestTransforms)
  const inner = useRef<BindingMapRef>(null)
  const project = async (lngLat: LngLat) => {
    if (!inner.current) throw new Error('@hozo/maps: the map has not mounted yet.')
    return inner.current.project(lngLat)
  }
  const [entries, registry] = useAccessibleEntries(project)
  const [popups] = useState(createPopupStore)
  const cover = useUncovered()
  const [projectPopup] = useState(() => (lngLat: LngLat) => project(lngLat))
  // The camera is followed only while a popup is drawn, so that a map
  // without one leaves the binding's region events unsubscribed.
  const following = useSyncExternalStore(popups.subscribe, popups.any)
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
  const region = (callback: BaseMapProps['onRegionDidChange']) => {
    type Event = Wrapped<Parameters<NonNullable<typeof callback>>[0]>
    if (!following) return callback && ((event: Event) => callback(event.nativeEvent))
    return (event: Event) => {
      popups.moved()
      callback?.(event.nativeEvent)
    }
  }
  // The list sits beside the native map rather than inside it, where the
  // binding would take its views for map content, so the two share a box.
  return (
    <View
      style={className ? [hozoClasses(className), style] : style}
      onLayout={following ? () => popups.resized() : undefined}
    >
      {/* On iOS the map is an accessibility container. Naming a sibling
          underneath it keeps the annotations individually reachable. */}
      {Platform.OS === 'ios' && (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={props.accessibilityLabel}
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, bottom: 0, right: 0, zIndex: -2 }}
        />
      )}
      <BindingMap
        ref={inner}
        {...props}
        {...(cover.frameProps && {
          onDidFinishRenderingFrame: () => { cover.frameProps?.onDidFinishRenderingFrame(); (props as any).onDidFinishRenderingFrame?.() },
          onDidFinishRenderingFrameFully: () => { cover.frameProps?.onDidFinishRenderingFrameFully(); (props as any).onDidFinishRenderingFrameFully?.() },
        })}
        style={{ flex: 1 }}
        onPress={onPress && ((event: Wrapped<PressEvent>) => onPress(pressOf(event)))}
        onLongPress={onLongPress && ((event: Wrapped<PressEvent>) => onLongPress(pressOf(event)))}
        onRegionWillChange={region(onRegionWillChange)}
        onRegionIsChanging={region(onRegionIsChanging)}
        onRegionDidChange={region(onRegionDidChange)}
        // Always heard, unlike the region events: a popup shown later must
        // know whether the map is ready to project for it.
        onDidFinishLoadingMap={() => {
          popups.loaded()
          cover.loaded()
          onDidFinishLoadingMap?.()
        }}
        onDidFailLoadingMap={onDidFailLoadingMap && (() => onDidFailLoadingMap())}
      >
        <AccessibleEntriesContext.Provider value={registry}>
          <PopupContext.Provider value={popups}>{children}</PopupContext.Provider>
        </AccessibleEntriesContext.Provider>
        {cover.layer}
      </BindingMap>
      <PopupHost store={popups} project={projectPopup} />
      <EntryList entries={entries} label={accessibilityListLabel} />
    </View>
  )
}

/**
 * The entries as views TalkBack and VoiceOver reach in order after the map.
 * They are drawn under the map, which covers them, and take no touches: a
 * sighted user presses the map, and a screen reader activates an entry
 * through its accessibility action. Android leaves a view drawn at
 * `opacity: 0` out of the accessibility tree, so that is not used.
 */
function EntryList({ entries, label }: { entries: AccessibleEntry[]; label?: string }) {
  if (entries.length === 0) return null
  return (
    <View
      role="list"
      accessibilityLabel={label}
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: 0, zIndex: -1 }}
    >
      {entries.map((entry) => (
        <View
          key={entry.key}
          accessible
          accessibilityRole={entry.activate ? 'button' : 'text'}
          accessibilityLabel={entry.label}
          accessibilityActions={entry.activate ? [{ name: 'activate' }] : undefined}
          onAccessibilityAction={entry.activate && (() => entry.activate?.())}
        >
          <Text>{entry.label}</Text>
        </View>
      ))}
    </View>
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
  featureLabel,
  ...props
}: GeoJSONSourceProps & { children?: ReactNode }) {
  const fallback = useId()
  useFeatureEntries(props.id ?? fallback, props.data, featureLabel, onPress)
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

export function Marker({
  onPress,
  accessibilityLabel,
  children,
  ...props
}: MarkerProps & { children: ReactElement }) {
  const fallback = useId()
  const id = props.id ?? fallback
  useAccessibleGroup(
    `marker:${id}`,
    accessibilityLabel
      ? [
          {
            key: `marker:${id}`,
            label: accessibilityLabel,
            activate: onPress && (() => onPress({ id, lngLat: props.lngLat })),
          },
        ]
      : [],
  )
  // MapLibre's iOS Marker renders a ViewAnnotation. Its accessibility button
  // reads the annotation title, not the child view or our separate list entry.
  const ios = Platform.OS === 'ios'
  const Pin = ios ? BindingViewAnnotation : BindingMarker
  const child = children.props as { 'aria-label'?: string; accessibilityLabel?: string }
  return (
    <Pin
      {...props}
      {...(ios && {
        title: child['aria-label'] || child.accessibilityLabel || accessibilityLabel,
        // MapLibre reparents the annotation into the map. Hide only the
        // empty Fabric host left at the origin, not the annotation button.
        accessibilityElementsHidden: true,
      })}
      onPress={(
        event: Wrapped<{ id: string; lngLat: [number, number] }> & { stopPropagation(): void },
      ) => {
        // Like the Web marker, own the tap even when only the child handles it.
        // Source presses, in contrast, intentionally bubble to the map.
        event.stopPropagation()
        const { id, lngLat } = event.nativeEvent
        onPress?.({ id, lngLat })
      }}
    >
      {children}
    </Pin>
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

/**
 * The binding's user location dot, with each position reported through
 * `onUpdate` in the shape the Web half reports it.
 */
export function UserLocation({
  accuracy = false,
  heading = false,
  minDisplacement,
  onUpdate,
  onPress,
  accessibilityLabel,
}: UserLocationProps) {
  const current = useCurrentPosition({ minDisplacement })
  const position = useMemo((): UserPosition | undefined => {
    if (!current?.coords) return undefined
    const { longitude, latitude, accuracy: radius, heading: course } = current.coords
    return {
      lngLat: [longitude, latitude],
      accuracy: radius ?? undefined,
      heading: course ?? undefined,
      timestamp: current.timestamp,
    }
  }, [current])
  const latest = useRef(onUpdate)
  latest.current = onUpdate
  useEffect(() => {
    if (position) latest.current?.(position)
  }, [position])
  useAccessibleGroup(
    'user-location',
    accessibilityLabel && position
      ? [{ key: 'user-location', label: accessibilityLabel, activate: onPress }]
      : [],
  )
  return (
    <BindingUserLocation
      accuracy={accuracy}
      heading={heading}
      minDisplacement={minDisplacement}
      onPress={onPress}
    />
  )
}
