import { Text, View } from '@hozo/core'
import { Spinner } from '@hozo/ui'

export function SpinnerDemo() {
  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-4">
        <Spinner size="sm" />
        <Spinner />
        <Spinner size="lg" accessibilityLabel="Loading results" />
      </View>
      <View className="flex-row items-center gap-2">
        <Spinner size="sm" decorative />
        <Text className="text-sm text-hozo-text-body">Saving...</Text>
      </View>
    </View>
  )
}
