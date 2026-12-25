import { CanvasDemo } from '@hozo/example-showcase/canvas'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'Media/Canvas',
  component: CanvasDemo,
} satisfies Meta<typeof CanvasDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}
