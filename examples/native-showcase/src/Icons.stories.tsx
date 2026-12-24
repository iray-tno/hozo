import { IconsDemo } from '@hozo/example-showcase'
import type { Meta, StoryObj } from '@storybook/react-native'
import { withScene } from './scene.tsx'

const meta = {
  title: 'Media/Icons',
  component: IconsDemo,
  decorators: [withScene],
} satisfies Meta<typeof IconsDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}
