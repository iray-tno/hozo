// `@hozo/ui`'s PasswordInput and SearchInput (#2931), empty and filled, in a
// `Field` and alone.

import { View } from '@hozo/primitives'
import { Field, PasswordInput, SearchInput } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/PasswordSearch',
} satisfies Meta

export default meta

export const Password: StoryObj = {
  render: () => (
    <View className="w-full max-w-md gap-6 bg-hozo-surface p-6">
      <Field label="Password">
        {(control) => (
          <PasswordInput
            {...control}
            autoComplete="current-password"
            defaultValue="correct horse"
          />
        )}
      </Field>
      <Field label="New password" error="Use at least 12 characters.">
        {(control) => (
          <PasswordInput {...control} autoComplete="new-password" defaultValue="short" />
        )}
      </Field>
      <PasswordInput accessibilityLabel="Locked password" defaultValue="locked" disabled />
    </View>
  ),
}

export const Search: StoryObj = {
  render: () => (
    <View className="w-full max-w-md gap-6 bg-hozo-surface p-6">
      <SearchInput accessibilityLabel="Search projects" placeholder="Search projects" />
      <SearchInput accessibilityLabel="Search people" defaultValue="ada" />
    </View>
  ),
}
