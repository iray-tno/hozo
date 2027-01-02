import { Text, View } from '@hozo/core'
import { Icon, type IconNode } from '@hozo/svg'
import { Button, IconButton } from '@hozo/ui'
import { useState } from 'react'

// From any set with Lucide's shape; these are Lucide's (ISC licence).
const PLUS: IconNode = [
  ['path', { d: 'M5 12h14' }],
  ['path', { d: 'M12 5v14' }],
]
const MINUS: IconNode = [['path', { d: 'M5 12h14' }]]
const CROSS: IconNode = [
  ['path', { d: 'M18 6 6 18' }],
  ['path', { d: 'm6 6 12 12' }],
]
const REDO: IconNode = [
  ['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }],
  ['path', { d: 'M3 3v5h5' }],
]

export function IconButtonDemo() {
  const [count, setCount] = useState(1)
  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-2">
        <IconButton
          accessibilityLabel="Remove one"
          icon={<Icon icon={MINUS} />}
          disabled={count === 0}
          onPress={() => setCount(count - 1)}
        />
        <IconButton
          accessibilityLabel="Add one"
          icon={<Icon icon={PLUS} />}
          tone="accent"
          onPress={() => setCount(count + 1)}
        />
        <Button icon={<Icon icon={REDO} />} onPress={() => setCount(1)}>
          Reset
        </Button>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <IconButton
          accessibilityLabel="Add ten"
          icon={<Icon icon={PLUS} />}
          shape="round"
          onPress={() => setCount(count + 10)}
        />
        <IconButton
          accessibilityLabel="Remove all"
          icon={<Icon icon={CROSS} />}
          shape="round"
          size="sm"
          tone="danger"
          onPress={() => setCount(0)}
        />
      </View>
      <Text accessibilityLiveRegion="polite" className="text-sm text-hozo-text-muted">
        In the basket: {count}
      </Text>
    </View>
  )
}
