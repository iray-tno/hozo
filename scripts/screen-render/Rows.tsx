import { Pressable, Text, View } from '@hozo/core'
import { look } from './look'

const press = () => {}

export function Compiled({ active, label }) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        onPress={press}
        className={active ? 'h-10 bg-white' : 'h-8 bg-black'}
      >
        <Text>{label}</Text>
      </Pressable>
    </View>
  )
}

export function Dynamic({ active, label }) {
  return (
    <View>
      <Pressable accessibilityRole="button" onPress={press} className={look(active)}>
        <Text>{label}</Text>
      </Pressable>
    </View>
  )
}
