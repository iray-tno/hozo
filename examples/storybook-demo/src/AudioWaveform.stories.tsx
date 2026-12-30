import type { Meta, StoryObj } from '@storybook/react-vite'
import { AudioWaveformDemo } from '../../../apps/landing/src/examples/ui/AudioWaveformDemo.tsx'

const meta = { title: 'UI/AudioWaveform', component: AudioWaveformDemo } satisfies Meta<
  typeof AudioWaveformDemo
>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
