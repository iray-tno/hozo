import { Text, View } from '@hozo/core'
import { Separator } from '@hozo/ui'

export function SeparatorDemo() {
  return (
    <View className="gap-3">
      <Text className="text-sm text-hozo-text-body">Account</Text>
      <Separator />
      <Text className="text-sm text-hozo-text-body">Notifications</Text>
      <View className="flex-row items-center gap-3">
        <Text className="text-sm text-hozo-text-body">Docs</Text>
        <Separator orientation="vertical" decorative />
        <Text className="text-sm text-hozo-text-body">Blog</Text>
        <Separator orientation="vertical" decorative />
        <Text className="text-sm text-hozo-text-body">Changelog</Text>
      </View>
    </View>
  )
}
