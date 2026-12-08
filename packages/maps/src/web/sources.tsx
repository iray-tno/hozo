import type { SourceSpecification } from '@maplibre/maplibre-gl-style-spec'
import type { GeoJSONSource as MapLibreGeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import { type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef } from 'react'
import { useFeatureEntries } from '../accessible-entries.js'
import type {
  GeoJSONSourceProps,
  ImageSourceProps,
  PressableSourceProps,
  RasterDEMSourceProps,
  RasterSourceProps,
  TileSourceProps,
  VectorSourceProps,
} from '../types.js'
import { SourceContext, type SourceContextValue, useMapContext } from './context.js'
import { uniqueFeatures } from './features.js'

/** An id that stays the same for the life of the component, as on Native. */
export function useStableId(prefix: string, given: string | undefined): string {
  const generated = useId()
  const first = useRef(given ?? `${prefix}${generated.replace(/[^a-zA-Z0-9]/g, '')}`)
  return first.current
}

function removeSource(map: MapLibreMap, id: string) {
  if (!map.style || !map.getSource(id)) return
  // A source cannot go while a layer still draws it. React cleans up the
  // source before its child layers, so the layers go here first.
  for (const layer of map.getStyle()?.layers ?? []) {
    if ('source' in layer && layer.source === id) map.removeLayer(layer.id)
  }
  map.removeSource(id)
}

function usePress(id: string, layers: Set<string>, press: PressableSourceProps) {
  const { map } = useMapContext('Source')
  const latest = useRef(press)
  latest.current = press
  useEffect(() => {
    const listener = (event: {
      point: { x: number; y: number }
      lngLat: { lng: number; lat: number }
    }) => {
      const { onPress, hitbox } = latest.current
      if (!onPress || layers.size === 0) return
      const { x, y } = event.point
      const box: [[number, number], [number, number]] = [
        [x - (hitbox?.left ?? 0), y - (hitbox?.top ?? 0)],
        [x + (hitbox?.right ?? 0), y + (hitbox?.bottom ?? 0)],
      ]
      const present = [...layers].filter((layer) => map.getLayer(layer))
      const features = map.queryRenderedFeatures(box, { layers: present })
      if (features.length === 0) return
      onPress({
        lngLat: [event.lngLat.lng, event.lngLat.lat],
        point: [x, y],
        features: uniqueFeatures(features),
      })
    }
    map.on('click', listener)
    return () => {
      map.off('click', listener)
    }
  }, [map, layers])
  void id
}

/**
 * Adds `spec` as source `id` while mounted. `key` is what, when it changes,
 * means the source must be replaced rather than updated.
 */
function useSource(id: string, spec: SourceSpecification, replaceKey: string) {
  const { map, styleGeneration } = useMapContext('Source')
  const latest = useRef(spec)
  latest.current = spec
  // A layout effect, so the source exists before any child layer's
  // (passive) effect adds a layer that draws it: React runs children's
  // effects before their parent's.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `replaceKey` stands for the spec; `styleGeneration` re-adds the source after `setStyle` dropped it.
  useLayoutEffect(() => {
    map.addSource(id, latest.current)
    return () => removeSource(map, id)
  }, [map, id, replaceKey, styleGeneration])
}

function SourceScope({
  id,
  layers,
  children,
}: {
  id: string
  layers: Set<string>
  children?: ReactNode
}) {
  const value = useMemo<SourceContextValue>(() => ({ id, layers }), [id, layers])
  return <SourceContext.Provider value={value}>{children}</SourceContext.Provider>
}

function useLayerSet() {
  return useMemo(() => new Set<string>(), [])
}

export function GeoJSONSource({
  id: given,
  data,
  onPress,
  hitbox,
  featureLabel,
  children,
  ...options
}: GeoJSONSourceProps & { children?: ReactNode }) {
  const id = useStableId('geojson', given)
  const layers = useLayerSet()
  const { map, styleGeneration } = useMapContext('GeoJSONSource')
  const initialData = useRef(data)
  // `data` changes are `setData`, which keeps the layers and the view; the
  // other options are fixed at creation in maplibre-gl, so they replace it.
  useSource(id, { type: 'geojson', data: initialData.current, ...options }, JSON.stringify(options))
  // biome-ignore lint/correctness/useExhaustiveDependencies: after `setStyle` the source is added again with the first data, so `styleGeneration` puts the current data back.
  useEffect(() => {
    if (data === initialData.current) return
    const source = map.getSource(id) as MapLibreGeoJSONSource | undefined
    source?.setData(data)
  }, [map, id, data, styleGeneration])
  usePress(id, layers, { onPress, hitbox })
  useFeatureEntries(id, data, featureLabel, onPress)
  return (
    <SourceScope id={id} layers={layers}>
      {children}
    </SourceScope>
  )
}

function tileSpec(type: 'vector' | 'raster' | 'raster-dem', props: TileSourceProps) {
  const { id: _id, onPress: _press, hitbox: _hitbox, ...options } = props
  const spec = { type, ...options } as SourceSpecification
  return spec
}

function TileSource({
  type,
  prefix,
  children,
  ...props
}: TileSourceProps & {
  type: 'vector' | 'raster' | 'raster-dem'
  prefix: string
  children?: ReactNode
}) {
  const id = useStableId(prefix, props.id)
  const layers = useLayerSet()
  const spec = tileSpec(type, props)
  useSource(id, spec, JSON.stringify(spec))
  usePress(id, layers, props)
  return (
    <SourceScope id={id} layers={layers}>
      {children}
    </SourceScope>
  )
}

export function VectorSource(props: VectorSourceProps & { children?: ReactNode }) {
  return <TileSource {...props} type="vector" prefix="vector" />
}

export function RasterSource(props: RasterSourceProps & { children?: ReactNode }) {
  return <TileSource {...props} type="raster" prefix="raster" />
}

export function RasterDEMSource(props: RasterDEMSourceProps & { children?: ReactNode }) {
  return <TileSource {...props} type="raster-dem" prefix="rasterdem" />
}

export function ImageSource({
  id: given,
  url,
  coordinates,
  children,
}: ImageSourceProps & { children?: ReactNode }) {
  const id = useStableId('image', given)
  const layers = useLayerSet()
  const spec: SourceSpecification = { type: 'image', url, coordinates }
  useSource(id, spec, JSON.stringify(spec))
  return (
    <SourceScope id={id} layers={layers}>
      {children}
    </SourceScope>
  )
}
