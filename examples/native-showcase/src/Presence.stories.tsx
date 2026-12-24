import { PresenceDemo } from '@hozo/example-showcase'
import type { Meta, StoryObj } from '@storybook/react-native'
import { withScene } from './scene.tsx'

const meta = {
  title: 'Primitives/Presence',
  component: PresenceDemo,
  decorators: [withScene],
} satisfies Meta<typeof PresenceDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}
