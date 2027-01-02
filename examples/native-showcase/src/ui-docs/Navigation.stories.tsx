import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Navigation' } satisfies Meta
export default meta
type Story = StoryObj

function BreadcrumbPreview() {
  const { BreadcrumbDemo } = require('../../../../apps/landing/src/examples/ui/BreadcrumbDemo.tsx')
  // There is no docs router in the app; the parent links open the live site.
  return <BreadcrumbDemo basePath="https://iray-tno.github.io/hozo" />
}

export const Breadcrumb: Story = {
  render: () => <Preview page="breadcrumb" load={() => BreadcrumbPreview} />,
}
export const Pagination: Story = {
  render: () => (
    <Preview
      page="pagination"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/PaginationDemo.tsx').PaginationDemo
      }
    />
  ),
}
export const Stepper: Story = {
  render: () => (
    <Preview
      page="stepper"
      load={() => require('../../../../apps/landing/src/examples/ui/StepperDemo.tsx').StepperDemo}
    />
  ),
}
export const Tabs: Story = {
  render: () => (
    <Preview
      page="tabs"
      load={() => require('../../../../apps/landing/src/examples/ui/TabsDemo.tsx').TabsDemo}
    />
  ),
}
