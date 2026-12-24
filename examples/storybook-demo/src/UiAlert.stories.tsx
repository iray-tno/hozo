// `@hozo/ui`'s Alert with a title, an action and a dismiss button (#3002), in
// each tone, and with only one of them.

import { View } from '@hozo/primitives'
import { Alert } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'UI/Alert',
} satisfies Meta

export default meta

const nothing = () => {}

export const Default: StoryObj = {
  render: () => (
    <View className="w-full max-w-md gap-3 bg-hozo-surface p-6">
      <Alert
        tone="danger"
        live="assertive"
        title="Payment failed"
        action={{ label: 'Try again', onPress: nothing }}
        onDismiss={nothing}
      >
        Your card was declined.
      </Alert>
      <Alert tone="accent" live="polite" onDismiss={nothing}>
        Draft saved.
      </Alert>
      <Alert title="Read only" action={{ label: 'Ask for access', onPress: nothing }}>
        You can look at this page but not change it.
      </Alert>
    </View>
  ),
}
