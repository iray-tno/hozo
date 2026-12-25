import { CanvasDemo } from '@hozo/example-showcase/canvas'
import type { Meta, StoryObj } from '@storybook/react-native'
import { withScene } from './scene.tsx'

const meta = {
  title: 'Media/Canvas',
  component: CanvasDemo,
  decorators: [withScene],
} satisfies Meta<typeof CanvasDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}
