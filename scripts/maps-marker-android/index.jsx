// Replaces examples/react-native-app/index.js in maplibre-react-native v11.5.2.
import { Camera, Map as MapView, Marker } from '@maplibre/maplibre-react-native'
import { useRef, useState } from 'react'
import { AppRegistry, PixelRatio, Pressable, Text, View } from 'react-native'
import { name } from './app.json'

const style = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeeeee' } }],
}
const office = [20, 20]

function Probe() {
  const map = useRef(null)
  const box = useRef(null)
  const [position, setPosition] = useState('loading')
  const [events, setEvents] = useState([])
  const log = (value) => setEvents((old) => [...old, value])
  function locate() {
    box.current.measureInWindow(async (left, top) => {
      const [x, y] = await map.current.project(office)
      const px = (dp) => Math.round(dp * PixelRatio.get())
      setPosition(`anchor:${px(left + x)},${px(top + y)},${px(32)}`)
    })
  }
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ height: 110, paddingTop: 40 }}>
        {position} events:{events.join(',')}
      </Text>
      <View ref={box} collapsable={false} style={{ flex: 1 }}>
        <MapView
          ref={map}
          style={{ flex: 1 }}
          mapStyle={style}
          onDidFinishLoadingMap={locate}
          onPress={() => log('map')}
        >
          <Camera initialViewState={{ center: [0, 0], zoom: 2 }} />
          <Marker id="office" lngLat={office} anchor="bottom" onPress={() => log('marker')}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Office pin"
              onPress={() => log('child')}
              style={{ width: 32, height: 32, backgroundColor: '#dc2626' }}
            />
          </Marker>
        </MapView>
      </View>
    </View>
  )
}

AppRegistry.registerComponent(name, () => Probe)
