// DIAGNOSTIC for #3215, not for main: how often a still Map stays covered.
import { Map as MapView, Marker } from '@hozo/maps'
import { useEffect, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

const mapStyle = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#00ff00' } }],
}
const variants = ['still', 'marker', 'light']

export function App() {
  const [index, setIndex] = useState(0)
  return <Screen key={index} index={index} next={() => setIndex(index + 1)} />
}

function Screen({ index, next }) {
  const variant = variants[index % variants.length]
  const seen = useRef([])
  const [light, setLight] = useState()
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const saw = (name) => () => {
    seen.current.push(name)
    if (name !== 'loaded') return
    if (variant === 'light') setLight({ intensity: 0.51 })
    timer.current = setTimeout(
      () => console.log(`HOZO_COVER ${index} ${variant} ${seen.current.join(',')}`),
      2000,
    )
  }
  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: 110 }}>
        <Pressable onPress={next} style={{ position: 'absolute', top: 60, right: 0, padding: 16 }}>
          <Text>Next {index}</Text>
        </Pressable>
      </View>
      <MapView
        style={{ flex: 1 }}
        mapStyle={mapStyle}
        light={light}
        onDidFinishLoadingStyle={saw('style')}
        onDidFinishLoadingMap={saw('loaded')}
        onDidFinishRenderingFrame={saw('f')}
        onDidFinishRenderingFrameFully={saw('F')}
      >
        {variant === 'marker' && (
          <Marker id="office" lngLat={[20, 20]}>
            <View style={{ width: 32, height: 32, backgroundColor: '#dc2626' }} />
          </Marker>
        )}
      </MapView>
    </View>
  )
}

export default App
