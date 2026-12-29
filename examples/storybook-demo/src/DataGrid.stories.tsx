import type { Meta, StoryObj } from '@storybook/react-vite'
import { DataGridDemo } from '../../../apps/landing/src/examples/ui/DataGridDemo.tsx'

const meta = { title: 'UI/DataGrid', component: DataGridDemo } satisfies Meta<typeof DataGridDemo>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
