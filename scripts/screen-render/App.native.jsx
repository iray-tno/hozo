import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Bench from './Bench'

const styles = StyleSheet.create({
  off: { height: 32, backgroundColor: '#000' },
  on: { height: 40, backgroundColor: '#fff' },
})
const press = () => {}
function Hand({ active, label }) {
  return (
    <View>
      <Pressable accessibilityRole="button" onPress={press} style={active ? styles.on : styles.off}>
        <Text>{label}</Text>
      </Pressable>
    </View>
  )
}
const height = (host) => new Promise((resolve) => host.measure((_x, _y, _width, h) => resolve(h)))
function Host({ ref, children }) {
  return (
    <View ref={ref} collapsable={false} style={{ flexShrink: 0 }}>
      {children}
    </View>
  )
}

export default function App() {
  const [result, finish] = useState(null)
  if (__DEV__) throw new Error('Expected a release build')
  return result ? (
    <Text accessibilityLabel={`bench:${JSON.stringify(result)}`}>Done</Text>
  ) : (
    <Bench Host={Host} Hand={Hand} height={height} finish={finish} />
  )
}
