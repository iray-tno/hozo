import { IconsDemo } from '@hozo/example-showcase'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'Media/Icons',
  component: IconsDemo,
} satisfies Meta<typeof IconsDemo>

export default meta

export const Default: StoryObj<typeof meta> = {}
