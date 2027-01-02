// Error boundaries that have caught, for the device walk to see (#2701).
//
// Nothing in the other stories throws, so neither fallback had been drawn on a
// device. Each story here throws on every render, and the `ui-docs` walk
// captures it as `failure-<name>.png` (`UI_FAILURE_SCENES` in
// `scripts/ui-docs-evidence.mjs`, which waits for the same text).
//
// Release builds only: a development build would also put React's caught-error
// log on screen, over the fallback.

import { ErrorBoundary } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-native'

function Throws(): never {
  throw new Error('Thrown on purpose by the Diagnostics/Failures story')
}

// The themed fallback draws the default message. The bare one is given its
// own, so a themed fallback that broke on a device, and was replaced by the
// bare one, cannot pass for itself.
function ThemedFallback() {
  return (
    <ErrorBoundary labels={{ message: 'Bare fallback: the themed one failed' }}>
      <Throws />
    </ErrorBoundary>
  )
}

// What remains when the fallback throws as well: the bare fallback, built
// from React Native alone.
function BareFallback() {
  return (
    <ErrorBoundary
      fallback={() => <Throws />}
      labels={{ message: 'Bare fallback, after the fallback threw' }}
    >
      <Throws />
    </ErrorBoundary>
  )
}

const meta = {
  title: 'Diagnostics/Failures',
  component: ThemedFallback,
} satisfies Meta<typeof ThemedFallback>
export default meta
type Story = StoryObj<typeof meta>

export const Themed: Story = { render: ThemedFallback }
export const Bare: Story = { render: BareFallback }
