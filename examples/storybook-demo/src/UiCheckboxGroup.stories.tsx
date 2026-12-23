// `@hozo/ui`'s CheckboxGroup (#2932): select-all while some are chosen, with a
// disabled option it leaves alone, and a group with an error.

import { View } from '@hozo/primitives'
import { CheckboxGroup } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/CheckboxGroup',
} satisfies Meta

export default meta

export const Default: StoryObj = {
  render: () => (
    <View className="w-full max-w-md gap-6 bg-hozo-surface p-6">
      <CheckboxGroup
        label="Delivery days"
        description="We deliver in the morning."
        selectAllLabel="Every day"
        defaultValue={['mon']}
        options={[
          { value: 'mon', label: 'Monday' },
          { value: 'tue', label: 'Tuesday' },
          { value: 'sun', label: 'Sunday', disabled: true },
        ]}
      />
      <CheckboxGroup
        label="Contact by"
        error="Choose at least one."
        options={[
          { value: 'mail', label: 'Email' },
          { value: 'phone', label: 'Phone' },
        ]}
      />
    </View>
  ),
}
