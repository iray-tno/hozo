import type { Map as MapLibreMap } from 'maplibre-gl'
import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  AccessibleEntriesContext,
  type AccessibleEntry,
  useAccessibleEntries,
} from '../accessible-entries.js'
import { applyRequestTransforms, checkRequestTransforms } from '../request-transforms.js'
import type {
  BaseMapProps,
  LngLat,
  LngLatBounds,
  MapRef,
  PixelPoint,
  PressEvent,
  ViewState,
  ViewStateChangeEvent,
} from '../types.js'
import { MapContext, type MapContextValue } from './context.js'
import { uniqueFeatures } from './features.js'

export type MapProps = BaseMapProps & {
  style?: CSSProperties
  className?: string
  children?: ReactNode
  ref?: Ref<MapRef>
}

/** Set on the event data of moves the `Camera` animates, so events can say so. */
export const ANIMATED = 'hozoAnimated'

function lngLatOf(value: { lng: number; lat: number }): LngLat {
  return [value.lng, value.lat]
}

export function viewStateOf(map: MapLibreMap): ViewState {
  const bounds = map.getBounds()
  return {
    center: lngLatOf(map.getCenter()),
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
    bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
  }
}

function pressOf(event: {
  lngLat: { lng: number; lat: number }
  point: { x: number; y: number }
}): PressEvent {
  return { lngLat: lngLatOf(event.lngLat), point: [event.point.x, event.point.y] }
}

type Interaction = Pick<
  BaseMapProps,
  'dragPan' | 'touchZoom' | 'doubleTapZoom' | 'touchRotate' | 'touchPitch'
>

function applyInteraction(map: MapLibreMap, options: Interaction) {
  const toggle = (handler: { enable(): void; disable(): void }, on: boolean | undefined) =>
    on === false ? handler.disable() : handler.enable()
  toggle(map.dragPan, options.dragPan)
  toggle(map.scrollZoom, options.touchZoom)
  toggle(map.boxZoom, options.touchZoom)
  toggle(map.doubleClickZoom, options.doubleTapZoom)
  toggle(map.dragRotate, options.touchRotate)
  toggle(map.touchPitch, options.touchPitch)
  if (options.touchZoom === false) map.touchZoomRotate.disable()
  else {
    map.touchZoomRotate.enable()
    if (options.touchRotate === false) map.touchZoomRotate.disableRotation()
    else map.touchZoomRotate.enableRotation()
  }
}

// Off screen until it holds focus, then shown over the map's corner, so a
// keyboard user sees where focus is.
const hiddenList: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  border: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
}
const shownList: CSSProperties = {
  position: 'absolute',
  top: 8,
  left: 8,
  zIndex: 3,
  maxHeight: 'calc(100% - 16px)',
  overflow: 'auto',
  margin: 0,
  padding: 8,
  listStyle: 'none',
  background: 'white',
  color: 'black',
  borderRadius: 4,
  boxShadow: '0 1px 4px rgb(0 0 0 / 0.3)',
}

// The list can be clicked while it is shown, so an entry is at least the 24 by
// 24 pixels of WCAG 2.5.8, whatever the app's reset does to a button.
const entryButton: CSSProperties = { minWidth: 24, minHeight: 24 }

function EntryList({ entries, label }: { entries: AccessibleEntry[]; label?: string }) {
  const [focused, setFocused] = useState(false)
  if (entries.length === 0) return null
  return (
    <ul
      aria-label={label}
      style={focused ? shownList : hiddenList}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
    >
      {entries.map((entry) => (
        <li key={entry.key}>
          {entry.activate ? (
            <button type="button" onClick={entry.activate} style={entryButton}>
              {entry.label}
            </button>
          ) : (
            entry.label
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * A MapLibre map. Children (`Camera`, sources, `Marker`, `Images`) render
 * once the style has loaded.
 *
 * Load `maplibre-gl/dist/maplibre-gl.css` once in the app: markers and
 * controls are positioned by it.
 */
function MapView({
  mapStyle,
  accessibilityLabel,
  accessibilityListLabel,
  style,
  className,
  children,
  ref,
  testID,
  attribution,
  ...rest
}: MapProps) {
  checkRequestTransforms(rest.requestTransforms)
  const container = useRef<HTMLDivElement>(null)
  const [context, setContext] = useState<MapContextValue | null>(null)
  // Handlers change every render; the map's listeners read the latest.
  const latest = useRef(rest)
  latest.current = rest
  const initialStyle = useRef(mapStyle)
  const initialLabel = useRef(accessibilityLabel)
  const initialAttribution = useRef(attribution)

  useEffect(() => {
    let cancelled = false
    let created: MapLibreMap | undefined
    Promise.all([import('maplibre-gl'), import('./worker-url.js')]).then(
      ([maplibre, { workerUrl }]) => {
        // An app that set its own URL keeps it.
        if (workerUrl && !maplibre.getWorkerUrl()) maplibre.setWorkerUrl(workerUrl)
        const element = container.current
        if (cancelled || !element) return
        const map = new maplibre.Map({
          container: element,
          style: initialStyle.current,
          // Passing undefined replaces MapLibre's default just as false does.
          ...(initialAttribution.current === false ? { attributionControl: false } : {}),
          locale: { 'Map.Title': initialLabel.current },
          // Read on every request, so a change applies to the next one.
          transformRequest: (url) => {
            const rules = latest.current.requestTransforms
            return rules?.length ? applyRequestTransforms(rules, url) : undefined
          },
        })
        created = map
        applyInteraction(map, latest.current)

        let generation = 0
        map.on('style.load', () => {
          generation += 1
          setContext({ map, maplibre, styleGeneration: generation })
        })
        map.on('load', () => latest.current.onDidFinishLoadingMap?.())
        map.on('error', () => {
          if (!map.loaded()) latest.current.onDidFailLoadingMap?.()
        })
        map.on('click', (event) => latest.current.onPress?.(pressOf(event)))
        // A long press on touch and a secondary click both arrive as this.
        map.on('contextmenu', (event) => latest.current.onLongPress?.(pressOf(event)))
        const region =
          (handler: 'onRegionWillChange' | 'onRegionIsChanging' | 'onRegionDidChange') =>
          (event: { originalEvent?: unknown }) => {
            const callback = latest.current[handler]
            if (!callback) return
            const change: ViewStateChangeEvent = {
              ...viewStateOf(map),
              animated: (event as Record<string, unknown>)[ANIMATED] === true,
              userInteraction: event.originalEvent !== undefined,
            }
            callback(change)
          }
        map.on('movestart', region('onRegionWillChange'))
        map.on('move', region('onRegionIsChanging'))
        map.on('moveend', region('onRegionDidChange'))
      },
      (error: unknown) => {
        if (!cancelled) {
          latest.current.onDidFailLoadingMap?.()
          console.error('@hozo/maps: could not load maplibre-gl.', error)
        }
      },
    )
    return () => {
      cancelled = true
      created?.remove()
    }
  }, [])

  const map = context?.map
  const [entries, registry] = useAccessibleEntries(async (lngLat) => {
    if (!map) throw new Error('@hozo/maps: the map has not loaded yet.')
    const point = map.project(lngLat)
    return [point.x, point.y]
  })
  useEffect(() => {
    if (map && mapStyle !== initialStyle.current) {
      initialStyle.current = mapStyle
      map.setStyle(mapStyle)
    }
  }, [map, mapStyle])

  useEffect(() => {
    map?.getCanvas().setAttribute('aria-label', accessibilityLabel)
  }, [map, accessibilityLabel])

  const { dragPan, touchZoom, doubleTapZoom, touchRotate, touchPitch } = rest
  useEffect(() => {
    if (map) applyInteraction(map, { dragPan, touchZoom, doubleTapZoom, touchRotate, touchPitch })
  }, [map, dragPan, touchZoom, doubleTapZoom, touchRotate, touchPitch])

  useImperativeHandle(ref, (): MapRef => {
    const ready = () => {
      if (!map) throw new Error('@hozo/maps: the map has not loaded yet.')
      return map
    }
    const at = async <T,>(read: (map: MapLibreMap) => T) => read(ready())
    return {
      getCenter: () => at((m) => lngLatOf(m.getCenter())),
      getZoom: () => at((m) => m.getZoom()),
      getBearing: () => at((m) => m.getBearing()),
      getPitch: () => at((m) => m.getPitch()),
      getBounds: () => at((m) => viewStateOf(m).bounds as LngLatBounds),
      getViewState: () => at(viewStateOf),
      project: (lngLat) =>
        at((m) => {
          const point = m.project(lngLat)
          return [point.x, point.y] as PixelPoint
        }),
      unproject: (point) => at((m) => lngLatOf(m.unproject(point))),
      queryRenderedFeatures: (where, options) =>
        at((m) => {
          const query = { layers: options?.layers, filter: options?.filter }
          const features = where
            ? m.queryRenderedFeatures(where, query)
            : m.queryRenderedFeatures(query)
          return uniqueFeatures(features)
        }),
    }
  }, [map])

  return (
    <div
      ref={container}
      className={className}
      data-testid={testID}
      // Until the style has loaded there is no canvas label and no list of
      // what is on the map, only an empty box; `aria-busy` says the content
      // is still coming rather than that there is none.
      aria-busy={context ? undefined : true}
      style={{ position: 'relative', width: '100%', height: '100%', ...style }}
    >
      {context && (
        <MapContext.Provider value={context}>
          <AccessibleEntriesContext.Provider value={registry}>
            {children}
          </AccessibleEntriesContext.Provider>
        </MapContext.Provider>
      )}
      <EntryList entries={entries} label={accessibilityListLabel} />
    </div>
  )
}

// `Map`, as the binding and maplibre-gl name it, without shadowing the
// global inside this module.
export { MapView as Map }
