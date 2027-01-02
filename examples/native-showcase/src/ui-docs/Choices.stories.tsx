import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Choices' } satisfies Meta
export default meta
type Story = StoryObj

export const Checkbox: Story = {
  render: () => (
    <Preview
      page="checkbox"
      load={() => require('../../../../apps/landing/src/examples/ui/CheckboxDemo.tsx').CheckboxDemo}
    />
  ),
}
export const CheckboxGroup: Story = {
  render: () => (
    <Preview
      page="checkbox-group"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/CheckboxGroupDemo.tsx').CheckboxGroupDemo
      }
    />
  ),
}
export const ColorPicker: Story = {
  render: () => (
    <Preview
      page="color-picker"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/ColorPickerDemo.tsx').ColorPickerDemo
      }
    />
  ),
}
export const Combobox: Story = {
  render: () => (
    <Preview
      page="combobox"
      load={() => require('../../../../apps/landing/src/examples/ui/ComboboxDemo.tsx').ComboboxDemo}
    />
  ),
}
export const Listbox: Story = {
  render: () => (
    <Preview
      page="listbox"
      load={() => require('../../../../apps/landing/src/examples/ui/ListboxDemo.tsx').ListboxDemo}
    />
  ),
}
export const NativeSelect: Story = {
  render: () => (
    <Preview
      page="native-select"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/NativeSelectDemo.tsx').NativeSelectDemo
      }
    />
  ),
}
export const RadioGroup: Story = {
  render: () => (
    <Preview
      page="radio-group"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/RadioGroupDemo.tsx').RadioGroupDemo
      }
    />
  ),
}
export const SegmentedControl: Story = {
  render: () => (
    <Preview
      page="segmented-control"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/SegmentedControlDemo.tsx')
          .SegmentedControlDemo
      }
    />
  ),
}
export const Select: Story = {
  render: () => (
    <Preview
      page="select"
      load={() => require('../../../../apps/landing/src/examples/ui/SelectDemo.tsx').SelectDemo}
    />
  ),
}
export const Slider: Story = {
  render: () => (
    <Preview
      page="slider"
      load={() => require('../../../../apps/landing/src/examples/ui/SliderDemo.tsx').SliderDemo}
    />
  ),
}
export const Switch: Story = {
  render: () => (
    <Preview
      page="switch"
      load={() => require('../../../../apps/landing/src/examples/ui/SwitchDemo.tsx').SwitchDemo}
    />
  ),
}
