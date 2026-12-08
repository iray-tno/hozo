import type { FilterSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { useContext, useEffect, useRef } from 'react'
import { SourceContext, useMapContext } from './context.js'
import { useStableId } from './sources.js'

type OptionalId<T> = T extends { id: string } ? Omit<T, 'id'> & { id?: string } : T
type OptionalSource<T> = T extends { source: string } ? Omit<T, 'source'> & { source?: string } : T

/**
 * A style layer, written as the style spec writes one. Inside a source
 * component, `source` defaults to that source.
 */
export type LayerProps = OptionalSource<OptionalId<LayerSpecification>> & {
  /** Insert below this layer. */
  beforeId?: string
}

type Values = Record<string, unknown> | undefined

function diff(previous: Values, next: Values, set: (name: string, value: unknown) => void): void {
  for (const name of new Set([...Object.keys(previous ?? {}), ...Object.keys(next ?? {})])) {
    const value = next?.[name]
    if (JSON.stringify(previous?.[name]) !== JSON.stringify(value)) set(name, value)
  }
}

function update(
  map: MapLibreMap,
  id: string,
  previous: LayerSpecification,
  next: LayerSpecification,
) {
  const prev = previous as LayerSpecification & {
    paint?: Values
    layout?: Values
    filter?: unknown
  }
  const spec = next as LayerSpecification & { paint?: Values; layout?: Values; filter?: unknown }
  diff(prev.paint, spec.paint, (name, value) =>
    map.setPaintProperty(id, name as never, value as never),
  )
  diff(prev.layout, spec.layout, (name, value) =>
    map.setLayoutProperty(id, name as never, value as never),
  )
  if (JSON.stringify(prev.filter) !== JSON.stringify(spec.filter)) {
    map.setFilter(id, (spec.filter as FilterSpecification | undefined) ?? null)
  }
  if (prev.minzoom !== spec.minzoom || prev.maxzoom !== spec.maxzoom) {
    map.setLayerZoomRange(id, spec.minzoom ?? 0, spec.maxzoom ?? 24)
  }
}

/** The parts of a layer that cannot change in place. */
function identity(spec: LayerSpecification): string {
  const source = 'source' in spec ? spec.source : undefined
  const sourceLayer = 'source-layer' in spec ? spec['source-layer'] : undefined
  return JSON.stringify([spec.type, source, sourceLayer])
}

export function Layer({ id: given, beforeId, ...props }: LayerProps) {
  const { map, styleGeneration } = useMapContext('Layer')
  const source = useContext(SourceContext)
  const id = useStableId('layer', given)
  const spec = {
    ...props,
    id,
    ...(props.type !== 'background' && source && !('source' in props && props.source)
      ? { source: source.id }
      : {}),
  } as LayerSpecification
  const added = useRef<LayerSpecification | null>(null)
  const replaceKey = identity(spec)

  // biome-ignore lint/correctness/useExhaustiveDependencies: `replaceKey` stands for what cannot change in place; `styleGeneration` re-adds after `setStyle`.
  useEffect(() => {
    map.addLayer(spec, beforeId && map.getLayer(beforeId) ? beforeId : undefined)
    added.current = spec
    source?.layers.add(id)
    return () => {
      source?.layers.delete(id)
      added.current = null
      if (map.style && map.getLayer(id)) map.removeLayer(id)
    }
  }, [map, id, replaceKey, styleGeneration])

  useEffect(() => {
    const previous = added.current
    if (!previous || previous === spec) return
    update(map, id, previous, spec)
    added.current = spec
  })

  useEffect(() => {
    if (beforeId && map.getLayer(id) && map.getLayer(beforeId)) map.moveLayer(id, beforeId)
  }, [map, id, beforeId])

  return null
}
