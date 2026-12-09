'use client'

import { Camera, GeoJSONSource, Layer, Map as MapView, type StyleSpecification } from '@hozo/maps'
import 'maplibre-gl/dist/maplibre-gl.css'

// A map with nothing about MapLibre's worker in it: `withHozo` has the
// bundler emit the worker and hands `@hozo/maps` its URL (#2656). Without
// that the square is not drawn, only the background.

const style: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#eef1e8' } }],
}
const square = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { name: 'Square' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [-10, -10],
            [10, -10],
            [10, 10],
            [-10, 10],
            [-10, -10],
          ],
        ],
      },
    },
  ],
}

export default function MapPage() {
  return (
    <MapView mapStyle={style} accessibilityLabel="A red square" style={{ height: 320 }}>
      <Camera initialViewState={{ center: [0, 0], zoom: 2 }} />
      <GeoJSONSource id="square" data={square}>
        <Layer id="fill" type="fill" paint={{ 'fill-color': '#ff0000' }} />
      </GeoJSONSource>
    </MapView>
  )
}
