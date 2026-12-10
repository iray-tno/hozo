// `@hozo/ui`'s NumberInput (#2657): a spinbutton between a step down and a
// step up. A reader hears the field's name, value and role together, and
// each button says which field it moves; the one at its bound is disabled.

import { View } from '@hozo/primitives'
import { NumberInput } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

function Booking() {
  return (
    <View className="max-w-xl w-full gap-4 bg-hozo-surface p-6">
      <NumberInput accessibilityLabel="Guests" defaultValue={8} min={1} max={8} />
      <NumberInput accessibilityLabel="Hours" defaultValue={1.5} min={0} step={0.5} />
    </View>
  )
}

const meta = {
  title: 'UI/NumberInput',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Booking /> }
