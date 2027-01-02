import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Buttons and menus' } satisfies Meta
export default meta
type Story = StoryObj

export const Button: Story = {
  render: () => (
    <Preview
      page="button"
      load={() => require('../../../../apps/landing/src/examples/ui/ButtonDemo.tsx').ButtonDemo}
    />
  ),
}
export const CommandPalette: Story = {
  render: () => (
    <Preview
      page="command-palette"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/CommandPaletteDemo.tsx')
          .CommandPaletteDemo
      }
    />
  ),
}
export const ContextMenu: Story = {
  render: () => (
    <Preview
      page="context-menu"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/ContextMenuDemo.tsx').ContextMenuDemo
      }
    />
  ),
}
export const IconButton: Story = {
  render: () => (
    <Preview
      page="icon-button"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/IconButtonDemo.tsx').IconButtonDemo
      }
    />
  ),
}
export const Menu: Story = {
  render: () => (
    <Preview
      page="menu"
      load={() => require('../../../../apps/landing/src/examples/ui/MenuDemo.tsx').MenuDemo}
    />
  ),
}
export const Toolbar: Story = {
  render: () => (
    <Preview
      page="toolbar"
      load={() => require('../../../../apps/landing/src/examples/ui/ToolbarDemo.tsx').ToolbarDemo}
    />
  ),
}
