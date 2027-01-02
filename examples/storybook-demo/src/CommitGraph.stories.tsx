import type { Meta, StoryObj } from '@storybook/react-vite'
import { Releases } from '../../../apps/landing/src/examples/commit-graph/Releases.tsx'
import { ShopHistory } from '../../../apps/landing/src/examples/commit-graph/ShopHistory.tsx'

const meta = { title: 'Data/CommitGraph', component: ShopHistory } satisfies Meta<
  typeof ShopHistory
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Customized: Story = { render: () => <Releases /> }
