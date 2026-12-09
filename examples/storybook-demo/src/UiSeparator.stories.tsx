// `@hozo/ui`'s Separator (#2657): a rule between two groups, read as a
// separator, and a decorative upright rule between links, which is not read
// at all -- the links are already separate.

import { Text, View } from '@hozo/primitives'
import { Separator } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

function Rules() {
  return (
    <View className="max-w-xl w-full gap-3 bg-hozo-surface p-6">
      <Text className="text-sm text-hozo-text-body">Account</Text>
      <Separator />
      <Text className="text-sm text-hozo-text-body">Notifications</Text>
      <View className="flex-row items-center gap-3">
        <Text className="text-sm text-hozo-text-body">Docs</Text>
        <Separator orientation="vertical" decorative />
        <Text className="text-sm text-hozo-text-body">Blog</Text>
      </View>
    </View>
  )
}

const meta = {
  title: 'UI/Separator',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Rules /> }
