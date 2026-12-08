import type { Map as MapLibreMap } from 'maplibre-gl'
import { createContext, useContext } from 'react'

export type MapContextValue = {
  map: MapLibreMap
  /**
   * Bumped each time the style (re)loads. `setStyle` drops every source and
   * layer the components added, so they add themselves again when it moves.
   */
  styleGeneration: number
  /** The `maplibre-gl` module, already loaded. */
  maplibre: typeof import('maplibre-gl')
}

export const MapContext = createContext<MapContextValue | null>(null)

export function useMapContext(component: string): MapContextValue {
  const value = useContext(MapContext)
  if (!value) throw new Error(`<${component}> must be inside <Map>.`)
  return value
}

export type SourceContextValue = {
  id: string
  /** Layers of this source register here, so a press can query them. */
  layers: Set<string>
}

export const SourceContext = createContext<SourceContextValue | null>(null)
