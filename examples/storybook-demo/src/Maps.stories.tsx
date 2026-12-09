// Maps (RFC 022): an interactive maplibre-gl map from @hozo/maps. The town
// is made up and drawn from inline GeoJSON, so the story fetches no tiles and
// renders the same offline as on the deployed Storybook. A screen reader
// reaches the stations through the map's own list, which is off screen until
// it has keyboard focus.

import {
  Camera,
  GeoJSONSource,
  Layer,
  type LngLat,
  Map as MapView,
  Popup,
  type StyleSpecification,
} from '@hozo/maps'
import { Button, Text, View } from '@hozo/primitives'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useState } from 'react'

// maplibre-gl looks for its worker beside its own module, which Vite does
// not copy; without this the map draws its background and nothing else.
setWorkerUrl(workerUrl)

const town: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#eef1e8' } }],
}

const polygon = (ring: LngLat[]) => ({
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'Polygon' as const, coordinates: [ring] },
    },
  ],
})
const water = polygon([
  [9.95, 50.0068],
  [10.05, 49.9978],
  [10.05, 49.9962],
  [9.95, 50.0052],
  [9.95, 50.0068],
])
const park = polygon([
  [9.982, 49.9975],
  [9.996, 49.9975],
  [9.996, 50.0035],
  [9.982, 50.0035],
  [9.982, 49.9975],
])
const streets = {
  type: 'FeatureCollection' as const,
  features: (
    [
      [
        [9.95, 49.996],
        [10.05, 49.996],
      ],
      [
        [9.978, 49.985],
        [9.978, 50.015],
      ],
      [
        [10.004, 49.985],
        [10.004, 50.015],
      ],
      [
        [10.004, 50.0],
        [10.05, 50.009],
      ],
    ] as LngLat[][]
  ).map((coordinates) => ({
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates },
  })),
}
const stations = {
  type: 'FeatureCollection' as const,
  features: (
    [
      ['Market Square', [9.978, 49.996], 12],
      ['Park Gate', [9.996, 49.9975], 4],
      ['Old Bridge', [10.004, 50.0006], 0],
      ['Station Road', [10.026, 50.0043], 7],
    ] as [string, LngLat, number][]
  ).map(([name, at, bikes], id) => ({
    type: 'Feature' as const,
    id,
    properties: { name, bikes },
    geometry: { type: 'Point' as const, coordinates: at },
  })),
}

function BikeStations() {
  const [selected, setSelected] = useState<{ name: string; bikes: number; at: LngLat } | null>(null)
  return (
    <View className="w-full max-w-2xl p-6">
      <MapView
        mapStyle={town}
        accessibilityLabel="Bike stations in town"
        accessibilityListLabel="Stations"
        style={{ height: 360 }}
      >
        <Camera initialViewState={{ center: [10.0, 50.0], zoom: 13 }} />
        <GeoJSONSource id="water" data={water}>
          <Layer id="river" type="fill" paint={{ 'fill-color': '#a9cbe6' }} />
        </GeoJSONSource>
        <GeoJSONSource id="parks" data={park}>
          <Layer id="park" type="fill" paint={{ 'fill-color': '#c4dfb0' }} />
        </GeoJSONSource>
        <GeoJSONSource id="streets" data={streets}>
          <Layer id="street" type="line" paint={{ 'line-color': '#ffffff', 'line-width': 6 }} />
        </GeoJSONSource>
        <GeoJSONSource
          id="stations"
          data={stations}
          featureLabel={(station) =>
            `${station.properties?.name}, ${station.properties?.bikes} bikes`
          }
          onPress={(e) => {
            const station = e.features[0]
            if (station?.geometry.type !== 'Point') return
            setSelected({
              name: String(station.properties?.name),
              bikes: Number(station.properties?.bikes),
              at: station.geometry.coordinates as LngLat,
            })
          }}
        >
          <Layer
            id="station"
            type="circle"
            paint={{
              'circle-radius': 8,
              'circle-color': '#2563eb',
              'circle-stroke-width': 2,
              'circle-stroke-color': '#ffffff',
            }}
          />
        </GeoJSONSource>
        {selected && (
          <Popup lngLat={selected.at} offset={[0, -12]}>
            <View className="gap-1 rounded-lg bg-white p-3 shadow-md">
              <Text className="font-semibold text-slate-900">{selected.name}</Text>
              <Text className="text-sm text-slate-700">
                {selected.bikes === 0 ? 'No bikes right now' : `${selected.bikes} bikes available`}
              </Text>
              <Button
                onPress={() => setSelected(null)}
                className="self-start text-sm text-blue-700 underline"
              >
                <Text>Close</Text>
              </Button>
            </View>
          </Popup>
        )}
      </MapView>
    </View>
  )
}

const meta = {
  title: 'Maps/Map',
  component: BikeStations,
} satisfies Meta<typeof BikeStations>
export default meta
export const Default: StoryObj<typeof meta> = {}
