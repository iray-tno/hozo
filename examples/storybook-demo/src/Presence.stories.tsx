import { PresenceDemo } from '@hozo/example-showcase'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'Primitives/Presence',
  component: PresenceDemo,
} satisfies Meta<typeof PresenceDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}
