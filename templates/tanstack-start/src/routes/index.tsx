import { Button, Heading, Paragraph, View } from '@hozo/core'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/')({ component: Home })

// Rendered on the server first, as HTML with compiled classes, then
// hydrated, which is when the button starts counting.
function Home() {
  const [count, setCount] = useState(0)
  return (
    <View className="gap-4 p-8">
      <Heading level={1} className="text-3xl font-bold text-brand">
        Hello, Hozo
      </Heading>
      <Paragraph className="text-gray-600">Compiled by Hozo, served by TanStack Start.</Paragraph>
      <Button
        className="self-start rounded-lg bg-brand px-4 py-2 text-white"
        onPress={() => setCount(count + 1)}
      >
        Pressed {count} times
      </Button>
    </View>
  )
}
