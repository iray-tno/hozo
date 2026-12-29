// What RFC 022 measures first (#2620): does @hozo/maps, over
// @maplibre/maplibre-react-native 11.5, draw a map, a GeoJSON layer and a
// marker on React Native 0.88, and do presses reach the app? The style is
// inline and draws no text.
//
// One raster source asks for `/raw/` tiles from `TILE_HOST`, which serves
// them only at `/tiles/`, with a `key` parameter and an `X-Hozo-Probe`
// header: they draw only if `requestTransforms` reaches the binding. 10.0.2.2
// is the Android emulator's address for the machine running it, and a debug
// build allows plain HTTP; the iOS simulator shares the machine's localhost.
// `UserLocation` needs the location permission
// granted to the app (`adb shell pm grant`) and a position, from a mock `fused`
// provider (docs/measurements/maps-android.md). The `Popup` above the square
// holds a button, which should take a tap and reach TalkBack where the
// marker's does not.
//
// Every event is logged with a `HOZO_MAPS` prefix (read it with
// `adb logcat -s ReactNativeJS`) and shown on screen, numbered, for the
// screenshot and for `scripts/ios-probe.mjs`, which reads it from the
// accessibility tree. The line under it says where the map drew its content,
// in window points, so that a driver taps a place and not a guess.

import {
  Camera,
  GeoJSONSource,
  Layer,
  type MapRef,
  Map as MapView,
  Marker,
  Popup,
  RasterSource,
  type StyleSpecification,
  UserLocation,
} from '@hozo/maps'
import { type ComponentRef, useRef, useState } from 'react'
import { Platform, Pressable, SafeAreaView, Text, View } from 'react-native'

const TILE_HOST = Platform.OS === 'ios' ? 'http://localhost:8787' : 'http://10.0.2.2:8787'

const PLACES = { square: [0, -5], empty: [-20, -20], office: [20, 20], popup: [0, 10] } as const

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

// What `scripts/popup-trail.mjs` finds in a recording: the map draws this
// point itself, and the popup's swatch should keep its distance to it.
const reference = {
  type: 'Feature' as const,
  properties: {},
  geometry: { type: 'Point' as const, coordinates: [-20, 10] },
}

export default function App() {
  const [events, setEvents] = useState<string[]>([])
  const [geometry, setGeometry] = useState('')
  const count = useRef(0)
  const map = useRef<MapRef>(null)
  const box = useRef<ComponentRef<typeof View>>(null)
  const loaded = useRef(false)
  const log = (line: string) => {
    console.log(`HOZO_MAPS ${line}`)
    count.current += 1
    const numbered = `${count.current} ${line}`
    setEvents((previous) => [...previous.slice(-5), numbered])
  }
  const locate = () => {
    // The binding's `project` throws natively before the map has loaded.
    if (!loaded.current) return
    box.current?.measureInWindow((x, y, width, height) => {
      Promise.all(
        Object.entries(PLACES).map(async ([name, [lng, lat]]) => {
          const point = await map.current?.project([lng, lat])
          return [name, point && [Math.round(x + point[0]), Math.round(y + point[1])]]
        }),
      ).then((places) =>
        setGeometry(JSON.stringify({ map: [x, y, width, height], ...Object.fromEntries(places) })),
      )
    })
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <View style={{ padding: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '600' }}>
          Maps probe
        </Text>
        <Text testID="events">{events.join('\n') || 'waiting'}</Text>
        <Text testID="geometry" numberOfLines={1} style={{ fontSize: 8 }}>
          {geometry}
        </Text>
      </View>
      {/* A later reading than the layout event, when the map has its new size. */}
      <View ref={box} style={{ flex: 1 }} onLayout={() => setTimeout(locate, 200)}>
        <MapView
          ref={map}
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
          onDidFinishLoadingMap={() => {
            loaded.current = true
            log('loaded')
            locate()
          }}
          onDidFailLoadingMap={() => log('failed')}
          onPress={(event) => log(`map press ${event.lngLat.map((n) => n.toFixed(1)).join(',')}`)}
          onRegionDidChange={(event) => {
            log(`region zoom ${event.zoom.toFixed(1)} user ${event.userInteraction}`)
            locate()
          }}
        >
          <Camera initialViewState={{ center: [0, 0], zoom: 2 }} />
          {/* The TalkBack release APK has no HTTP tile server. Keep the inline
              style and both interactive entries, and still wait for map load. */}
          {process.env.EXPO_PUBLIC_MAPS_TALKBACK !== '1' && (
            <RasterSource id="tiles" tiles={[`${TILE_HOST}/raw/{z}/{x}/{y}.png`]} tileSize={256}>
              <Layer id="tiles-layer" type="raster" paint={{ 'raster-opacity': 0.3 }} />
            </RasterSource>
          )}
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
          <GeoJSONSource id="reference" data={reference}>
            <Layer
              id="reference-circle"
              type="circle"
              paint={{ 'circle-color': '#ff00ff', 'circle-radius': 10 }}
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
              <View style={{ height: 16, backgroundColor: '#00ff00' }} />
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
      </View>
    </SafeAreaView>
  )
}
