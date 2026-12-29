import type { Meta, StoryObj } from '@storybook/react-vite'
import { ImageAnnotatorDemo } from '../../../apps/landing/src/examples/ui/ImageAnnotatorDemo.tsx'

const meta = { title: 'UI/ImageAnnotator', component: ImageAnnotatorDemo } satisfies Meta<
  typeof ImageAnnotatorDemo
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
