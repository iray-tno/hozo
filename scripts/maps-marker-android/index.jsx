// The workflow supplies the component imports in each app's workspace.

import { useRef, useState } from 'react'
import { PixelRatio, Pressable, Text, View } from 'react-native'
import { screens } from './marker-components'

const style = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeeeee' } }],
}
const office = [20, 20]

export function App() {
  const [index, setIndex] = useState(0)
  return (
    <Screen
      key={index}
      screen={screens[index]}
      next={() => setIndex((index + 1) % screens.length)}
    />
  )
}

function Screen({ screen, next }) {
  const { Camera, MapView, Marker, Popup, mapLabels, markerLabels } = screen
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
  const pinStyle = { width: 32, height: 32, backgroundColor: '#dc2626' }
  const pin = screen.passive ? (
    <View pointerEvents={screen.pointerEvents} style={pinStyle} />
  ) : (
    <Pressable
      disabled={screen.disabled}
      accessibilityRole="button"
      accessibilityLabel="Office pin"
      onPress={() => log('child')}
      style={pinStyle}
    />
  )
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ height: 110, paddingTop: 40, fontSize: 12 }}>
        {`${screen.name} ${position} events:${events.join(',')}`}
      </Text>
      {screens.length > 1 && (
        <Pressable
          accessibilityLabel="Next probe"
          onPress={next}
          style={{ position: 'absolute', top: 76, right: 8, padding: 6 }}
        >
          <Text>Next</Text>
        </Pressable>
      )}
      <View ref={box} collapsable={false} style={{ flex: 1 }}>
        <MapView
          {...mapLabels}
          ref={map}
          style={{ flex: 1 }}
          mapStyle={style}
          onDidFinishLoadingMap={locate}
          onPress={() => log('map')}
        >
          <Camera initialViewState={{ center: [0, 0], zoom: 2 }} />
          {Popup ? (
            <Popup lngLat={office} anchor="bottom">
              {pin}
            </Popup>
          ) : (
            <Marker
              {...markerLabels}
              id="office"
              lngLat={office}
              anchor="bottom"
              onPress={(event) => {
                if (screen.stop) event.stopPropagation()
                log('marker')
              }}
            >
              {pin}
            </Marker>
          )}
        </MapView>
      </View>
    </View>
  )
}

export default App
