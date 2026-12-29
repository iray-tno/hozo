import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResourceSchedulerDemo } from '../../../apps/landing/src/examples/ui/ResourceSchedulerDemo.tsx'

const meta = { title: 'UI/ResourceScheduler', component: ResourceSchedulerDemo } satisfies Meta<
  typeof ResourceSchedulerDemo
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
