// `@hozo/ui`'s Spinner (#2657): named "Loading" by default or by its caller,
// and silent beside words that already say what is happening.

import { Text, View } from '@hozo/primitives'
import { Spinner } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

function Spinners() {
  return (
    <View className="max-w-xl w-full gap-4 bg-hozo-surface p-6">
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

const meta = {
  title: 'UI/Spinner',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Spinners /> }
