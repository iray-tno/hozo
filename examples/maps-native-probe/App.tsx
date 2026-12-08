// What RFC 022 measures first (#2620): does @hozo/maps, over
// @maplibre/maplibre-react-native 11.5, draw a map, a GeoJSON layer and a
// marker on React Native 0.88, and do presses reach the app? The style is
// inline and draws no text.
//
// One raster source asks for `/raw/` tiles from `TILE_HOST`, which serves
// them only at `/tiles/`, with a `key` parameter and an `X-Hozo-Probe`
// header: they draw only if `requestTransforms` reaches the binding. 10.0.2.2
// is the Android emulator's address for the machine running it, and a debug
// build allows plain HTTP. `UserLocation` needs the location permission
// granted to the app (`adb shell pm grant`) and a position, from a mock `fused`
// provider (docs/measurements/maps-android.md). The `Popup` above the square
// holds a button, which should take a tap and reach TalkBack where the
// marker's does not.
//
// Every event is logged with a `HOZO_MAPS` prefix (read it with
// `adb logcat -s ReactNativeJS`) and shown on screen for the screenshot.

import {
  Camera,
  GeoJSONSource,
  Layer,
  Map as MapView,
  Marker,
  Popup,
  RasterSource,
  type StyleSpecification,
  UserLocation,
} from '@hozo/maps'
import { useState } from 'react'
import { Pressable, SafeAreaView, Text, View } from 'react-native'

const TILE_HOST = 'http://10.0.2.2:8787'

const style: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f8fafc' } }],
}

const square = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      id: 1,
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

export default function App() {
  const [events, setEvents] = useState<string[]>([])
  const log = (line: string) => {
    console.log(`HOZO_MAPS ${line}`)
    setEvents((previous) => [...previous.slice(-5), line])
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <View style={{ padding: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '600' }}>
          Maps probe
        </Text>
        <Text testID="events">{events.join('\n') || 'waiting'}</Text>
      </View>
      <MapView
        style={{ flex: 1 }}
        mapStyle={style}
        accessibilityLabel="Probe map: a blue square with an office pin"
        accessibilityListLabel="Places on the probe map"
        requestTransforms={[
          { type: 'url', match: '/raw/', find: '/raw/', replace: '/tiles/' },
          { type: 'searchParam', match: '/tiles/', name: 'key', value: 'abc' },
          { type: 'header', match: '/tiles/', name: 'X-Hozo-Probe', value: 'yes' },
        ]}
        attribution={false}
        onDidFinishLoadingMap={() => log('loaded')}
        onDidFailLoadingMap={() => log('failed')}
        onPress={(event) => log(`map press ${event.lngLat.map((n) => n.toFixed(1)).join(',')}`)}
        onRegionDidChange={(event) =>
          log(`region zoom ${event.zoom.toFixed(1)} user ${event.userInteraction}`)
        }
      >
        <Camera initialViewState={{ center: [0, 0], zoom: 2 }} />
        <RasterSource id="tiles" tiles={[`${TILE_HOST}/raw/{z}/{x}/{y}.png`]} tileSize={256}>
          <Layer id="tiles-layer" type="raster" paint={{ 'raster-opacity': 0.3 }} />
        </RasterSource>
        <GeoJSONSource
          id="square"
          data={square}
          featureLabel={(feature) => feature.properties?.name}
          onPress={(event) =>
            log(`source press ${event.features.map((f) => f.properties?.name).join(',')}`)
          }
        >
          <Layer
            id="square-fill"
            type="fill"
            paint={{ 'fill-color': '#2563eb', 'fill-opacity': 0.6 }}
          />
        </GeoJSONSource>
        <Marker
          id="office"
          lngLat={[20, 20]}
          anchor="bottom"
          accessibilityLabel="Office"
          onPress={(event) => log(`marker press ${event.id}`)}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Office pin"
            onPress={() => log('pin pressable')}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#dc2626' }}
          />
        </Marker>
        <Popup lngLat={[0, 10]} offset={[0, -8]}>
          <Pressable
            accessibilityRole="button"
            onPress={() => log('popup pressed')}
            style={{ backgroundColor: '#ffffff', borderRadius: 6, padding: 8 }}
          >
            <Text>Open square</Text>
          </Pressable>
        </Popup>
        <UserLocation
          accuracy
          accessibilityLabel="Your location"
          onUpdate={(position) =>
            log(`location ${position.lngLat.map((n) => n.toFixed(2)).join(',')}`)
          }
        />
      </MapView>
    </SafeAreaView>
  )
}
