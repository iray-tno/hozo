import type { Meta, StoryObj } from '@storybook/react-vite'
import { GanttChartDemo } from '../../../apps/landing/src/examples/ui/GanttChartDemo.tsx'

const meta = { title: 'UI/GanttChart', component: GanttChartDemo } satisfies Meta<
  typeof GanttChartDemo
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
