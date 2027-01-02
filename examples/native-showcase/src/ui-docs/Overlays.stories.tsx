import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Overlays' } satisfies Meta
export default meta
type Story = StoryObj

export const AlertDialog: Story = {
  render: () => (
    <Preview
      page="alert-dialog"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/AlertDialogDemo.tsx').AlertDialogDemo
      }
    />
  ),
}
export const BottomSheet: Story = {
  render: () => (
    <Preview
      page="bottom-sheet"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/BottomSheetDemo.tsx').BottomSheetDemo
      }
    />
  ),
}
export const Dialog: Story = {
  render: () => (
    <Preview
      page="dialog"
      load={() => require('../../../../apps/landing/src/examples/ui/DialogDemo.tsx').DialogDemo}
    />
  ),
}
export const Drawer: Story = {
  render: () => (
    <Preview
      page="drawer"
      load={() => require('../../../../apps/landing/src/examples/ui/DrawerDemo.tsx').DrawerDemo}
    />
  ),
}
export const Popover: Story = {
  render: () => (
    <Preview
      page="popover"
      load={() => require('../../../../apps/landing/src/examples/ui/PopoverDemo.tsx').PopoverDemo}
    />
  ),
}
export const Tooltip: Story = {
  render: () => (
    <Preview
      page="tooltip"
      load={() => require('../../../../apps/landing/src/examples/ui/TooltipDemo.tsx').TooltipDemo}
    />
  ),
}
