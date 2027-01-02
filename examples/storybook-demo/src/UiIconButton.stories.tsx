// `@hozo/ui`'s IconButton: each tone in both shapes and sizes, beside the
// Button it has to line up with, and Button's own icons.

import { View } from '@hozo/primitives'
import { Icon, type IconNode } from '@hozo/svg'
import { Button, IconButton } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

const PLUS: IconNode = [
  ['path', { d: 'M5 12h14' }],
  ['path', { d: 'M12 5v14' }],
]

const TONES = ['accent', 'neutral', 'quiet', 'danger'] as const

function Gallery() {
  return (
    <View className="gap-4 bg-hozo-surface p-6">
      {(['md', 'sm'] as const).map((size) => (
        <View key={size} className="flex-row flex-wrap items-center gap-2">
          {TONES.map((tone) => (
            <IconButton
              key={tone}
              accessibilityLabel={`Add, ${tone}`}
              tone={tone}
              size={size}
              icon={<Icon icon={PLUS} />}
            />
          ))}
          {TONES.map((tone) => (
            <IconButton
              key={tone}
              accessibilityLabel={`Remove, ${tone}`}
              tone={tone}
              size={size}
              shape="round"
              icon="×"
            />
          ))}
          <IconButton
            accessibilityLabel="Add, disabled"
            size={size}
            disabled
            icon={<Icon icon={PLUS} />}
          />
          <Button size={size}>Beside</Button>
        </View>
      ))}
      {(['square', 'pill'] as const).map((shape) => (
        <View key={shape} className="flex-row flex-wrap items-center gap-2">
          {TONES.map((tone) => (
            <Button key={tone} tone={tone} shape={shape} icon={<Icon icon={PLUS} />}>
              Add
            </Button>
          ))}
          <Button shape={shape} size="sm" icon={<Icon icon={PLUS} />} iconPosition="end">
            Add
          </Button>
          <Button shape={shape} disabled icon={<Icon icon={PLUS} />}>
            Add
          </Button>
          <Button shape={shape} tone="quiet" icon={<Icon icon={PLUS} />} iconPosition="top">
            Add
          </Button>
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
