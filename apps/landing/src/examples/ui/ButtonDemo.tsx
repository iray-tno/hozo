import { Text, View } from '@hozo/core'
import { Icon, type IconNode } from '@hozo/svg'
import { Button } from '@hozo/ui'
import { useState } from 'react'

// From any set with Lucide's shape; these are Lucide's (ISC licence).
const CHECK: IconNode = [['path', { d: 'M20 6 9 17l-5-5' }]]
const NEXT: IconNode = [
  ['path', { d: 'M5 12h14' }],
  ['path', { d: 'm12 5 7 7-7 7' }],
]
const PLUS: IconNode = [
  ['path', { d: 'M5 12h14' }],
  ['path', { d: 'M12 5v14' }],
]

export function ButtonDemo() {
  const [pressed, setPressed] = useState('nothing yet')
  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap gap-2">
        <Button tone="accent" onPress={() => setPressed('Accent')}>
          Accent
        </Button>
        <Button tone="neutral" onPress={() => setPressed('Neutral')}>
          Neutral
        </Button>
        <Button tone="quiet" onPress={() => setPressed('Quiet')}>
          Quiet
        </Button>
        <Button tone="danger" onPress={() => setPressed('Danger')}>
          Danger
        </Button>
        <Button tone="accent" size="sm" onPress={() => setPressed('Small')}>
          Small
        </Button>
        <Button tone="neutral" disabled onPress={() => setPressed('Disabled')}>
          Disabled
        </Button>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Button tone="accent" icon={<Icon icon={CHECK} />} onPress={() => setPressed('Done')}>
          Done
        </Button>
        <Button icon={<Icon icon={NEXT} />} iconPosition="end" onPress={() => setPressed('Next')}>
          Next
        </Button>
        <Button shape="pill" icon={<Icon icon={PLUS} />} onPress={() => setPressed('Add')}>
          Add
        </Button>
        <Button
          tone="quiet"
          icon={<Icon icon={PLUS} />}
          iconPosition="top"
          onPress={() => setPressed('New')}
        >
          New
        </Button>
      </View>
      <Text className="text-sm text-hozo-text-muted">Last pressed: {pressed}</Text>
    </View>
  )
}
