// `@hozo/ui`'s Progress (#2657): a named progress bar read as a whole
// percentage, and one with no end known, which has no value to read.

import { View } from '@hozo/primitives'
import { Progress } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

function Bars() {
  return (
    <View className="max-w-xl w-full gap-4 bg-hozo-surface p-6">
      <Progress value={40} accessibilityLabel="Uploading photo.jpg" />
      <Progress value={2} max={3} accessibilityLabel="Step 2 of 3" />
      <Progress accessibilityLabel="Syncing" />
    </View>
  )
}

const meta = {
  title: 'UI/Progress',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Bars /> }
