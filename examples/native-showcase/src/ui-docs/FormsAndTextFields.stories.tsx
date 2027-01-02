import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Forms and text fields' } satisfies Meta
export default meta
type Story = StoryObj

export const FileDropzone: Story = {
  render: () => (
    <Preview
      page="file-dropzone"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/FileDropzoneDemo.tsx').FileDropzoneDemo
      }
    />
  ),
}
export const Form: Story = {
  render: () => (
    <Preview
      page="form"
      load={() => require('../../../../apps/landing/src/examples/ui/FormDemo.tsx').FormDemo}
    />
  ),
}
export const Input: Story = {
  render: () => (
    <Preview
      page="input"
      load={() => require('../../../../apps/landing/src/examples/ui/InputDemo.tsx').InputDemo}
    />
  ),
}
export const InputGroup: Story = {
  render: () => (
    <Preview
      page="input-group"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/InputGroupDemo.tsx').InputGroupDemo
      }
    />
  ),
}
export const NumberInput: Story = {
  render: () => (
    <Preview
      page="number-input"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/NumberInputDemo.tsx').NumberInputDemo
      }
    />
  ),
}
export const OtpInput: Story = {
  render: () => (
    <Preview
      page="otp-input"
      load={() => require('../../../../apps/landing/src/examples/ui/OtpInputDemo.tsx').OtpInputDemo}
    />
  ),
}
export const PasswordInput: Story = {
  render: () => (
    <Preview
      page="password-input"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/PasswordInputDemo.tsx').PasswordInputDemo
      }
    />
  ),
}
export const SearchInput: Story = {
  render: () => (
    <Preview
      page="search-input"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/SearchInputDemo.tsx').SearchInputDemo
      }
    />
  ),
}
export const TextArea: Story = {
  render: () => (
    <Preview
      page="text-area"
      load={() => require('../../../../apps/landing/src/examples/ui/TextAreaDemo.tsx').TextAreaDemo}
    />
  ),
}
