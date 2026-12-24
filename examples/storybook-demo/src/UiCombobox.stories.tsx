// `@hozo/ui`'s Combobox with `multiple` (#3003): what is chosen, and the list
// open under the field.

import { View } from '@hozo/primitives'
import { Combobox } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/Combobox',
} satisfies Meta

export default meta

const people = [
  { value: 'ada', label: 'Ada Lovelace' },
  { value: 'grace', label: 'Grace Hopper' },
  { value: 'katherine', label: 'Katherine Johnson' },
  { value: 'margaret', label: 'Margaret Hamilton', disabled: true },
]

const story = (open: boolean): StoryObj => ({
  render: () => (
    <View className="h-96 w-full max-w-xs bg-hozo-surface p-6">
      <Combobox
        multiple
        accessibilityLabel="Reviewers"
        placeholder="Add a reviewer"
        options={people}
        defaultValue={['grace', 'margaret']}
        defaultOpen={open}
      />
    </View>
  ),
})

export const Multiple = story(false)
export const MultipleOpen = story(true)
