import {
  ButtonDemo,
  DialogDemo,
  FormDemo,
  PathEditorDemo,
  PreferencesDemo,
  SortableBoardDemo,
  SortableDemo,
  SortableGridDemo,
  SortablePreviewDemo,
  SortableRowDemo,
  SortableScrollDemo,
  SortableTargetDemo,
  SvgFiltersDemo,
  TabsDemo,
  TypographyDemo,
} from '@hozo/example-showcase'
import type { Meta, StoryObj } from '@storybook/react-vite'
import './SharedShowcase.css'

const meta = {
  title: 'Showcase/Shared Web and Native',
  component: ButtonDemo,
  decorators: [
    (Story) => (
      <div className="shared-showcase">
        <Story />
      </div>
    ),
  ],
  args: { disabled: false },
  argTypes: { disabled: { control: 'boolean' } },
} satisfies Meta<typeof ButtonDemo>
export default meta
type Story = StoryObj<typeof meta>
export const Buttons: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Typography: Story = { render: () => <TypographyDemo /> }
export const Form: Story = { render: () => <FormDemo /> }
export const Preferences: Story = { render: () => <PreferencesDemo /> }
export const Sections: Story = { render: () => <TabsDemo /> }
export const Confirmation: Story = { render: () => <DialogDemo /> }
export const ConfirmationOpen: Story = { render: () => <DialogDemo initiallyOpen /> }
export const Reorder: Story = { render: () => <SortableDemo /> }
export const ReorderPath: Story = { render: () => <PathEditorDemo /> }
export const ReorderLong: Story = { render: () => <SortableScrollDemo /> }
export const ReorderGrid: Story = { render: () => <SortableGridDemo /> }
export const ReorderRow: Story = { render: () => <SortableRowDemo /> }
export const ReorderBoard: Story = { render: () => <SortableBoardDemo /> }
export const ReorderPreview: Story = { render: () => <SortablePreviewDemo /> }
export const ReorderTarget: Story = { render: () => <SortableTargetDemo /> }
export const SvgFilters: Story = { render: () => <SvgFiltersDemo /> }
