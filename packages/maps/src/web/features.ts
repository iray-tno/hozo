import type { Feature } from 'geojson'
import type { MapGeoJSONFeature } from 'maplibre-gl'

/**
 * maplibre-gl returns a feature once per tile it is drawn in, so a polygon
 * across four tiles comes back four times. One entry per feature is what a
 * press handler wants, and what the screen-reader list will need.
 */
export function uniqueFeatures(features: MapGeoJSONFeature[]): Feature[] {
  const seen = new Set<string>()
  const unique: Feature[] = []
  for (const feature of features) {
    const json = feature.toJSON() as Feature
    const key =
      feature.id !== undefined
        ? JSON.stringify([feature.source, feature.sourceLayer, feature.id])
        : JSON.stringify([feature.source, feature.sourceLayer, json.properties, json.geometry])
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(json)
  }
  return unique
}
