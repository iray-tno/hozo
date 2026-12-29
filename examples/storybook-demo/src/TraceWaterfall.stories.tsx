import type { Meta, StoryObj } from '@storybook/react-vite'
import { TraceWaterfallDemo } from '../../../apps/landing/src/examples/ui/TraceWaterfallDemo.tsx'

const meta = { title: 'UI/TraceWaterfall', component: TraceWaterfallDemo } satisfies Meta<
  typeof TraceWaterfallDemo
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
