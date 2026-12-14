import {
  DialogDemo,
  PathEditorDemo,
  PreferencesDemo,
  SortableBoardDemo,
  SortableDemo,
  SortableGridDemo,
  SortablePreviewDemo,
  SortableRowDemo,
  SortableScrollDemo,
  SortableTargetDemo,
  TabsDemo,
} from '@hozo/example-showcase'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ScrollView } from 'react-native'

const meta = {
  title: 'Patterns/Shared showcase',
  component: PreferencesDemo,
  decorators: [
    (Story) => (
      <ScrollView keyboardShouldPersistTaps="handled">
        <Story />
      </ScrollView>
    ),
  ],
} satisfies Meta<typeof PreferencesDemo>
export default meta
type Story = StoryObj<typeof meta>
export const Preferences: Story = {}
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
