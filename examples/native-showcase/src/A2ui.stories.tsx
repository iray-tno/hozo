import { A2uiBookingDemo, A2uiReportDemo } from '@hozo/example-showcase/a2ui'
import type { Meta, StoryObj } from '@storybook/react-native'
import { withScene } from './scene.tsx'

const meta = {
  title: 'A2UI/Surface',
  component: A2uiBookingDemo,
  decorators: [withScene],
} satisfies Meta<typeof A2uiBookingDemo>
export default meta
type Story = StoryObj<typeof meta>
export const Booking: Story = {}
export const Report: Story = { render: () => <A2uiReportDemo /> }
