import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Status and feedback' } satisfies Meta
export default meta
type Story = StoryObj

export const Alert: Story = {
  render: () => (
    <Preview
      page="alert"
      load={() => require('../../../../apps/landing/src/examples/ui/AlertDemo.tsx').AlertDemo}
    />
  ),
}
export const Badge: Story = {
  render: () => (
    <Preview
      page="badge"
      load={() => require('../../../../apps/landing/src/examples/ui/BadgeDemo.tsx').BadgeDemo}
    />
  ),
}
export const Progress: Story = {
  render: () => (
    <Preview
      page="progress"
      load={() => require('../../../../apps/landing/src/examples/ui/ProgressDemo.tsx').ProgressDemo}
    />
  ),
}
export const Skeleton: Story = {
  render: () => (
    <Preview
      page="skeleton"
      load={() => require('../../../../apps/landing/src/examples/ui/SkeletonDemo.tsx').SkeletonDemo}
    />
  ),
}
export const Spinner: Story = {
  render: () => (
    <Preview
      page="spinner"
      load={() => require('../../../../apps/landing/src/examples/ui/SpinnerDemo.tsx').SpinnerDemo}
    />
  ),
}
export const Toast: Story = {
  render: () => (
    <Preview
      page="toast"
      load={() => require('../../../../apps/landing/src/examples/ui/ToastDemo.tsx').ToastDemo}
    />
  ),
}
