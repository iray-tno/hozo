import { Button, Text, View } from '@hozo/core'
import { Camera, GeoJSONSource, Layer, type LngLat, Map as MapView, Popup } from '@hozo/maps'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useState } from 'react'

// Illustrative stations and bike counts, not a live availability feed.
const stations = {
  type: 'FeatureCollection' as const,
  features: (
    [
      ['Amsterdam Centraal', [4.9004, 52.378], 12],
      ['Dam Square', [4.8926, 52.3731], 4],
      ['Nieuwmarkt', [4.9003, 52.3723], 0],
      ['Waterlooplein', [4.9039, 52.3678], 7],
    ] as [string, LngLat, number][]
  ).map(([name, at, bikes], id) => ({
    type: 'Feature' as const,
    id,
    properties: { name, bikes },
    geometry: { type: 'Point' as const, coordinates: at },
  })),
}

export function BikeStations() {
  const [selected, setSelected] = useState<{ name: string; bikes: number; at: LngLat } | null>(null)

  return (
    <MapView
      mapStyle="https://tiles.openfreemap.org/styles/liberty"
      accessibilityLabel="Example bike stations in central Amsterdam"
      accessibilityListLabel="Stations"
      style={{ height: 320 }}
    >
      <Camera initialViewState={{ center: [4.8986, 52.3728], zoom: 13 }} />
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
            <Text className="font-semibold text-gray-900">{selected.name}</Text>
            <Text className="text-sm text-gray-700">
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
  )
}
