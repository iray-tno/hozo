import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Dates and times' } satisfies Meta
export default meta
type Story = StoryObj

export const Calendar: Story = {
  render: () => (
    <Preview
      page="calendar"
      load={() => require('../../../../apps/landing/src/examples/ui/CalendarDemo.tsx').CalendarDemo}
    />
  ),
}
export const DatePicker: Story = {
  render: () => (
    <Preview
      page="date-picker"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/DatePickerDemo.tsx').DatePickerDemo
      }
    />
  ),
}
export const DateRangePicker: Story = {
  render: () => (
    <Preview
      page="date-range-picker"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/DateRangePickerDemo.tsx')
          .DateRangePickerDemo
      }
    />
  ),
}
export const DateTimePicker: Story = {
  render: () => (
    <Preview
      page="date-time-picker"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/DateTimePickerDemo.tsx')
          .DateTimePickerDemo
      }
    />
  ),
}
export const TimePicker: Story = {
  render: () => (
    <Preview
      page="time-picker"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/TimePickerDemo.tsx').TimePickerDemo
      }
    />
  ),
}
