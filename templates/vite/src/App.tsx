import { Button, Heading, View } from '@hozo/core'
import { useState } from 'react'

export default function App() {
  const [count, setCount] = useState(0)
  return (
    <View className="gap-4 p-8">
      <Heading level={1} className="text-3xl font-bold text-brand">
        Hello, Hozo
      </Heading>
      <Button
        className="self-start rounded-lg bg-brand px-4 py-2 text-white"
        onPress={() => setCount(count + 1)}
      >
        Pressed {count} times
      </Button>
    </View>
  )
}
