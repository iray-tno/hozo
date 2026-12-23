// `@hozo/ui`'s AlertDialog (#2929), open: a reader hears the question and what
// answering it does before either button, and the safe one comes first.

import { Text, View } from '@hozo/primitives'
import { AlertDialog } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/AlertDialog',
} satisfies Meta

export default meta

export const Open: StoryObj = {
  render: () => (
    <View className="w-full max-w-xl bg-hozo-surface p-6">
      <Text className="text-sm text-hozo-text">Lighthouse, 12 builds</Text>
      <AlertDialog
        open
        title="Delete this project?"
        description="Every build and report goes with it. This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep project"
        tone="danger"
      />
    </View>
  ),
}
