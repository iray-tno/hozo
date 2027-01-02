// `@hozo/ui`'s IconButton: each tone in both shapes and sizes, beside the
// Button it has to line up with.

import { View } from '@hozo/primitives'
import { Button, IconButton } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const TONES = ['accent', 'neutral', 'quiet', 'danger'] as const

function Gallery() {
  return (
    <View className="gap-4 bg-hozo-surface p-6">
      {(['md', 'sm'] as const).map((size) => (
        <View key={size} className="flex-row flex-wrap items-center gap-2">
          {TONES.map((tone) => (
            <IconButton key={tone} accessibilityLabel={`Add, ${tone}`} tone={tone} size={size}>
              +
            </IconButton>
          ))}
          {TONES.map((tone) => (
            <IconButton
              key={tone}
              accessibilityLabel={`Remove, ${tone}`}
              tone={tone}
              size={size}
              shape="round"
            >
              ×
            </IconButton>
          ))}
          <IconButton accessibilityLabel="Add, disabled" size={size} disabled>
            +
          </IconButton>
          <Button size={size}>Beside</Button>
        </View>
      ))}
    </View>
  )
}

const meta = {
  title: 'UI/IconButton',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Gallery /> }
