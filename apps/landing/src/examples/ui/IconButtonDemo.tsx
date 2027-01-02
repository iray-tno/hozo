import { Text, View } from '@hozo/core'
import { Button, IconButton } from '@hozo/ui'
import { useState } from 'react'

export function IconButtonDemo() {
  const [count, setCount] = useState(1)
  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-2">
        <IconButton
          accessibilityLabel="Remove one"
          disabled={count === 0}
          onPress={() => setCount(count - 1)}
        >
          −
        </IconButton>
        <IconButton accessibilityLabel="Add one" tone="accent" onPress={() => setCount(count + 1)}>
          +
        </IconButton>
        <Button onPress={() => setCount(1)}>Reset</Button>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <IconButton accessibilityLabel="Add ten" shape="round" onPress={() => setCount(count + 10)}>
          ⊕
        </IconButton>
        <IconButton
          accessibilityLabel="Remove all"
          shape="round"
          size="sm"
          tone="danger"
          onPress={() => setCount(0)}
        >
          ×
        </IconButton>
      </View>
      <Text accessibilityLiveRegion="polite" className="text-sm text-hozo-text-muted">
        In the basket: {count}
      </Text>
    </View>
  )
}
