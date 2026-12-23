// `@hozo/ui`'s Select (#2933): closed in its states, and open with groups,
// descriptions and a disabled option.

import { View } from '@hozo/primitives'
import { Field, Select } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/Select',
} satisfies Meta

export default meta

const languages = [
  {
    label: 'Asia',
    options: [
      { value: 'ja', label: '日本語', description: 'Japanese' },
      { value: 'ko', label: '한국어', description: 'Korean' },
    ],
  },
  {
    label: 'Europe',
    options: [
      { value: 'fr', label: 'Français', description: 'French' },
      { value: 'it', label: 'Italiano', description: 'Italian, coming soon', disabled: true },
    ],
  },
]

export const Default: StoryObj = {
  render: () => (
    <View className="w-full max-w-md gap-6 bg-hozo-surface p-6">
      <Field label="Language">
        {(control) => <Select {...control} options={languages} defaultValue="ja" />}
      </Field>
      <Field label="Second language" error="Choose a language.">
        {(control) => <Select {...control} options={languages} placeholder="Choose a language" />}
      </Field>
      <Select accessibilityLabel="Locked language" options={languages} defaultValue="fr" disabled />
    </View>
  ),
}

export const Open: StoryObj = {
  render: () => (
    <View className="h-96 w-full max-w-md bg-hozo-surface p-6">
      <Select accessibilityLabel="Language" options={languages} defaultValue="ja" defaultOpen />
    </View>
  ),
}
