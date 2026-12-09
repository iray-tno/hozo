import { Text, View } from '@hozo/core'
import { Button, Progress } from '@hozo/ui'
import { useState } from 'react'

export function ProgressDemo() {
  const [done, setDone] = useState(40)
  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text className="text-sm text-hozo-text-body">Uploading photo.jpg: {done}%</Text>
        <Progress value={done} accessibilityLabel="Uploading photo.jpg" />
      </View>
      <View className="flex-row gap-2">
        <Button size="sm" onPress={() => setDone(Math.max(0, done - 20))}>
          Back
        </Button>
        <Button size="sm" onPress={() => setDone(Math.min(100, done + 20))}>
          Forward
        </Button>
      </View>
      <View className="gap-2">
        <Text className="text-sm text-hozo-text-body">Syncing, no end known</Text>
        <Progress accessibilityLabel="Syncing" />
      </View>
    </View>
  )
}
