// The /docs component previews, on a device (#1159).
//
// One story per docs page, rendering the demo file the page runs on the Web,
// imported from `apps/landing` rather than copied: the screenshot taken here
// is of the same source. `scripts/android-smoke.mjs` opens each one by its
// story id in the `ui-docs` scenario and captures it.
//
// Each demo is required when its story renders, not imported at the top. A
// demo that fails on React Native is information the docs want to show, and
// it must take down only its own story -- not the Storybook every other
// scenario drives. A render error is caught and shown in place for the same
// reason, so the screenshot shows the failure.
//
// The boundaries are `@hozo/ui`'s, which this file used to write by hand
// (decision 017 cites that one). Its fallback is still this file's own: the
// driver looks for the `UI docs <page> failed` label, and the screenshot
// should say what was thrown.

import { describeError, type FallbackProps, ScrollView, Text, View } from '@hozo/core'
import { ErrorBoundary } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-native'
import type { ComponentType, ErrorInfo } from 'react'

function Failure({ page, error }: { page: string } & Pick<FallbackProps, 'error'>) {
  return (
    <Text accessibilityLabel={`UI docs ${page} failed`} className="text-sm text-hozo-danger-text">
      {`This demo failed on React Native: ${describeError(error).message}`}
    </Text>
  )
}

/**
 * One line the driver collects from logcat, with the stack the screen has no
 * room for. On the outer boundary only: it also sees what the inner one
 * catches, so a reporter on both would log each failure twice.
 */
const report = (page: string) => (error: unknown, info: ErrorInfo) =>
  console.error(
    `[hozo-ui-docs] ${page}: ${describeError(error).message}`,
    describeError(error).stack ?? info.componentStack ?? '',
  )

function Load({ load }: { load: () => ComponentType }) {
  const Demo = load()
  return <Demo />
}

/**
 * The same surface the docs page puts a preview on (`UiStage`), with the
 * marker the driver waits for beside the demo rather than around it. It
 * scrolls, as the page does: a demo taller than the screen was cut off.
 */
function Preview({ page, load }: { page: string; load: () => ComponentType }) {
  // Outermost too: a failure in the surface itself must be shown and named,
  // not left to Storybook's own boundary, which says only that something
  // went wrong.
  return (
    <ErrorBoundary
      onError={report(page)}
      fallback={({ error }) => <Failure page={page} error={error} />}
    >
      <Surface page={page} load={load} />
    </ErrorBoundary>
  )
}

function Surface({ page, load }: { page: string; load: () => ComponentType }) {
  return (
    <ScrollView className="flex-1 bg-hozo-surface" keyboardShouldPersistTaps="handled">
      <View className="items-start p-6 text-hozo-text">
        <View className="w-full items-start">
          <ErrorBoundary fallback={({ error }) => <Failure page={page} error={error} />}>
            <Load load={load} />
          </ErrorBoundary>
        </View>
        {/* Its own one-point element, accessible so both platforms report it:
          iOS lists no label on a box that is not an accessibility element,
          and making the demo's box one would hide the demo's own tree --
          including the failure the boundary above shows, which the driver
          has to be able to see together with this marker. */}
        <View accessible accessibilityLabel={`UI docs ${page}`} className="size-px" />
      </View>
    </ScrollView>
  )
}

const meta = { title: 'UI/Docs' } satisfies Meta
export default meta
type Story = StoryObj

export const Accordion: Story = {
  render: () => (
    <Preview
      page="accordion"
      load={() => require('../../../apps/landing/src/examples/ui/AccordionDemo.tsx').AccordionDemo}
    />
  ),
}
export const Alert: Story = {
  render: () => (
    <Preview
      page="alert"
      load={() => require('../../../apps/landing/src/examples/ui/AlertDemo.tsx').AlertDemo}
    />
  ),
}
export const AlertDialog: Story = {
  render: () => (
    <Preview
      page="alert-dialog"
      load={() =>
        require('../../../apps/landing/src/examples/ui/AlertDialogDemo.tsx').AlertDialogDemo
      }
    />
  ),
}
export const AudioWaveform: Story = {
  render: () => (
    <Preview
      page="audio-waveform"
      load={() =>
        require('../../../apps/landing/src/examples/ui/AudioWaveformDemo.tsx').AudioWaveformDemo
      }
    />
  ),
}
export const Avatar: Story = {
  render: () => (
    <Preview
      page="avatar"
      load={() => require('../../../apps/landing/src/examples/ui/AvatarDemo.tsx').AvatarDemo}
    />
  ),
}
export const Badge: Story = {
  render: () => (
    <Preview
      page="badge"
      load={() => require('../../../apps/landing/src/examples/ui/BadgeDemo.tsx').BadgeDemo}
    />
  ),
}
export const BottomSheet: Story = {
  render: () => (
    <Preview
      page="bottom-sheet"
      load={() =>
        require('../../../apps/landing/src/examples/ui/BottomSheetDemo.tsx').BottomSheetDemo
      }
    />
  ),
}
function BreadcrumbPreview() {
  const { BreadcrumbDemo } = require('../../../apps/landing/src/examples/ui/BreadcrumbDemo.tsx')
  // There is no docs router in the app; the parent links open the live site.
  return <BreadcrumbDemo basePath="https://iray-tno.github.io/hozo" />
}

export const Breadcrumb: Story = {
  render: () => <Preview page="breadcrumb" load={() => BreadcrumbPreview} />,
}
export const Button: Story = {
  render: () => (
    <Preview
      page="button"
      load={() => require('../../../apps/landing/src/examples/ui/ButtonDemo.tsx').ButtonDemo}
    />
  ),
}
export const Calendar: Story = {
  render: () => (
    <Preview
      page="calendar"
      load={() => require('../../../apps/landing/src/examples/ui/CalendarDemo.tsx').CalendarDemo}
    />
  ),
}
export const Card: Story = {
  render: () => (
    <Preview
      page="card"
      load={() => require('../../../apps/landing/src/examples/ui/CardDemo.tsx').CardDemo}
    />
  ),
}
export const Carousel: Story = {
  render: () => (
    <Preview
      page="carousel"
      load={() => require('../../../apps/landing/src/examples/ui/CarouselDemo.tsx').CarouselDemo}
    />
  ),
}
export const Checkbox: Story = {
  render: () => (
    <Preview
      page="checkbox"
      load={() => require('../../../apps/landing/src/examples/ui/CheckboxDemo.tsx').CheckboxDemo}
    />
  ),
}
export const CheckboxGroup: Story = {
  render: () => (
    <Preview
      page="checkbox-group"
      load={() =>
        require('../../../apps/landing/src/examples/ui/CheckboxGroupDemo.tsx').CheckboxGroupDemo
      }
    />
  ),
}
export const Chip: Story = {
  render: () => (
    <Preview
      page="chip"
      load={() => require('../../../apps/landing/src/examples/ui/ChipDemo.tsx').ChipDemo}
    />
  ),
}
export const CodeBlock: Story = {
  render: () => (
    <Preview
      page="code-block"
      load={() => require('../../../apps/landing/src/examples/ui/CodeBlockDemo.tsx').CodeBlockDemo}
    />
  ),
}
export const CodeDiff: Story = {
  render: () => (
    <Preview
      page="code-diff"
      load={() => require('../../../apps/landing/src/examples/ui/CodeDiffDemo.tsx').CodeDiffDemo}
    />
  ),
}
export const ColorPicker: Story = {
  render: () => (
    <Preview
      page="color-picker"
      load={() =>
        require('../../../apps/landing/src/examples/ui/ColorPickerDemo.tsx').ColorPickerDemo
      }
    />
  ),
}
export const Combobox: Story = {
  render: () => (
    <Preview
      page="combobox"
      load={() => require('../../../apps/landing/src/examples/ui/ComboboxDemo.tsx').ComboboxDemo}
    />
  ),
}
export const CommandPalette: Story = {
  render: () => (
    <Preview
      page="command-palette"
      load={() =>
        require('../../../apps/landing/src/examples/ui/CommandPaletteDemo.tsx').CommandPaletteDemo
      }
    />
  ),
}
export const ContextMenu: Story = {
  render: () => (
    <Preview
      page="context-menu"
      load={() =>
        require('../../../apps/landing/src/examples/ui/ContextMenuDemo.tsx').ContextMenuDemo
      }
    />
  ),
}
export const DataGrid: Story = {
  render: () => (
    <Preview
      page="data-grid"
      load={() => require('../../../apps/landing/src/examples/ui/DataGridDemo.tsx').DataGridDemo}
    />
  ),
}
export const DatePicker: Story = {
  render: () => (
    <Preview
      page="date-picker"
      load={() =>
        require('../../../apps/landing/src/examples/ui/DatePickerDemo.tsx').DatePickerDemo
      }
    />
  ),
}
export const DateRangePicker: Story = {
  render: () => (
    <Preview
      page="date-range-picker"
      load={() =>
        require('../../../apps/landing/src/examples/ui/DateRangePickerDemo.tsx').DateRangePickerDemo
      }
    />
  ),
}
export const DateTimePicker: Story = {
  render: () => (
    <Preview
      page="date-time-picker"
      load={() =>
        require('../../../apps/landing/src/examples/ui/DateTimePickerDemo.tsx').DateTimePickerDemo
      }
    />
  ),
}
export const Dialog: Story = {
  render: () => (
    <Preview
      page="dialog"
      load={() => require('../../../apps/landing/src/examples/ui/DialogDemo.tsx').DialogDemo}
    />
  ),
}
export const Drawer: Story = {
  render: () => (
    <Preview
      page="drawer"
      load={() => require('../../../apps/landing/src/examples/ui/DrawerDemo.tsx').DrawerDemo}
    />
  ),
}
export const FileDropzone: Story = {
  render: () => (
    <Preview
      page="file-dropzone"
      load={() =>
        require('../../../apps/landing/src/examples/ui/FileDropzoneDemo.tsx').FileDropzoneDemo
      }
    />
  ),
}
export const Form: Story = {
  render: () => (
    <Preview
      page="form"
      load={() => require('../../../apps/landing/src/examples/ui/FormDemo.tsx').FormDemo}
    />
  ),
}
export const IconButton: Story = {
  render: () => (
    <Preview
      page="icon-button"
      load={() =>
        require('../../../apps/landing/src/examples/ui/IconButtonDemo.tsx').IconButtonDemo
      }
    />
  ),
}
export const ImageAnnotator: Story = {
  render: () => (
    <Preview
      page="image-annotator"
      load={() =>
        require('../../../apps/landing/src/examples/ui/ImageAnnotatorDemo.tsx').ImageAnnotatorDemo
      }
    />
  ),
}
export const Input: Story = {
  render: () => (
    <Preview
      page="input"
      load={() => require('../../../apps/landing/src/examples/ui/InputDemo.tsx').InputDemo}
    />
  ),
}

export const InputGroup: Story = {
  render: () => (
    <Preview
      page="input-group"
      load={() =>
        require('../../../apps/landing/src/examples/ui/InputGroupDemo.tsx').InputGroupDemo
      }
    />
  ),
}
export const Listbox: Story = {
  render: () => (
    <Preview
      page="listbox"
      load={() => require('../../../apps/landing/src/examples/ui/ListboxDemo.tsx').ListboxDemo}
    />
  ),
}
export const Markdown: Story = {
  render: () => (
    <Preview
      page="markdown"
      load={() => require('../../../apps/landing/src/examples/ui/MarkdownDemo.tsx').MarkdownDemo}
    />
  ),
}
export const Menu: Story = {
  render: () => (
    <Preview
      page="menu"
      load={() => require('../../../apps/landing/src/examples/ui/MenuDemo.tsx').MenuDemo}
    />
  ),
}
export const NativeSelect: Story = {
  render: () => (
    <Preview
      page="native-select"
      load={() =>
        require('../../../apps/landing/src/examples/ui/NativeSelectDemo.tsx').NativeSelectDemo
      }
    />
  ),
}
export const NumberInput: Story = {
  render: () => (
    <Preview
      page="number-input"
      load={() =>
        require('../../../apps/landing/src/examples/ui/NumberInputDemo.tsx').NumberInputDemo
      }
    />
  ),
}
export const OtpInput: Story = {
  render: () => (
    <Preview
      page="otp-input"
      load={() => require('../../../apps/landing/src/examples/ui/OtpInputDemo.tsx').OtpInputDemo}
    />
  ),
}
export const Pagination: Story = {
  render: () => (
    <Preview
      page="pagination"
      load={() =>
        require('../../../apps/landing/src/examples/ui/PaginationDemo.tsx').PaginationDemo
      }
    />
  ),
}
export const PasswordInput: Story = {
  render: () => (
    <Preview
      page="password-input"
      load={() =>
        require('../../../apps/landing/src/examples/ui/PasswordInputDemo.tsx').PasswordInputDemo
      }
    />
  ),
}
export const Popover: Story = {
  render: () => (
    <Preview
      page="popover"
      load={() => require('../../../apps/landing/src/examples/ui/PopoverDemo.tsx').PopoverDemo}
    />
  ),
}
export const Progress: Story = {
  render: () => (
    <Preview
      page="progress"
      load={() => require('../../../apps/landing/src/examples/ui/ProgressDemo.tsx').ProgressDemo}
    />
  ),
}
export const RadioGroup: Story = {
  render: () => (
    <Preview
      page="radio-group"
      load={() =>
        require('../../../apps/landing/src/examples/ui/RadioGroupDemo.tsx').RadioGroupDemo
      }
    />
  ),
}
export const ResizablePane: Story = {
  render: () => (
    <Preview
      page="resizable-pane"
      load={() =>
        require('../../../apps/landing/src/examples/ui/ResizablePaneDemo.tsx').ResizablePaneDemo
      }
    />
  ),
}
export const ResourceScheduler: Story = {
  render: () => (
    <Preview
      page="resource-scheduler"
      load={() =>
        require('../../../apps/landing/src/examples/ui/ResourceSchedulerDemo.tsx')
          .ResourceSchedulerDemo
      }
    />
  ),
}

export const SearchInput: Story = {
  render: () => (
    <Preview
      page="search-input"
      load={() =>
        require('../../../apps/landing/src/examples/ui/SearchInputDemo.tsx').SearchInputDemo
      }
    />
  ),
}
export const SegmentedControl: Story = {
  render: () => (
    <Preview
      page="segmented-control"
      load={() =>
        require('../../../apps/landing/src/examples/ui/SegmentedControlDemo.tsx')
          .SegmentedControlDemo
      }
    />
  ),
}
export const Select: Story = {
  render: () => (
    <Preview
      page="select"
      load={() => require('../../../apps/landing/src/examples/ui/SelectDemo.tsx').SelectDemo}
    />
  ),
}
export const Separator: Story = {
  render: () => (
    <Preview
      page="separator"
      load={() => require('../../../apps/landing/src/examples/ui/SeparatorDemo.tsx').SeparatorDemo}
    />
  ),
}
export const Skeleton: Story = {
  render: () => (
    <Preview
      page="skeleton"
      load={() => require('../../../apps/landing/src/examples/ui/SkeletonDemo.tsx').SkeletonDemo}
    />
  ),
}
export const Slider: Story = {
  render: () => (
    <Preview
      page="slider"
      load={() => require('../../../apps/landing/src/examples/ui/SliderDemo.tsx').SliderDemo}
    />
  ),
}
export const Spinner: Story = {
  render: () => (
    <Preview
      page="spinner"
      load={() => require('../../../apps/landing/src/examples/ui/SpinnerDemo.tsx').SpinnerDemo}
    />
  ),
}
export const Stack: Story = {
  render: () => (
    <Preview
      page="stack"
      load={() => require('../../../apps/landing/src/examples/ui/StackDemo.tsx').StackDemo}
    />
  ),
}
export const Stepper: Story = {
  render: () => (
    <Preview
      page="stepper"
      load={() => require('../../../apps/landing/src/examples/ui/StepperDemo.tsx').StepperDemo}
    />
  ),
}
export const Switch: Story = {
  render: () => (
    <Preview
      page="switch"
      load={() => require('../../../apps/landing/src/examples/ui/SwitchDemo.tsx').SwitchDemo}
    />
  ),
}
export const Table: Story = {
  render: () => (
    <Preview
      page="table"
      load={() => require('../../../apps/landing/src/examples/ui/TableDemo.tsx').TableDemo}
    />
  ),
}
export const Tabs: Story = {
  render: () => (
    <Preview
      page="tabs"
      load={() => require('../../../apps/landing/src/examples/ui/TabsDemo.tsx').TabsDemo}
    />
  ),
}
export const TextArea: Story = {
  render: () => (
    <Preview
      page="text-area"
      load={() => require('../../../apps/landing/src/examples/ui/TextAreaDemo.tsx').TextAreaDemo}
    />
  ),
}
export const TimePicker: Story = {
  render: () => (
    <Preview
      page="time-picker"
      load={() =>
        require('../../../apps/landing/src/examples/ui/TimePickerDemo.tsx').TimePickerDemo
      }
    />
  ),
}
export const Toast: Story = {
  render: () => (
    <Preview
      page="toast"
      load={() => require('../../../apps/landing/src/examples/ui/ToastDemo.tsx').ToastDemo}
    />
  ),
}
export const Toolbar: Story = {
  render: () => (
    <Preview
      page="toolbar"
      load={() => require('../../../apps/landing/src/examples/ui/ToolbarDemo.tsx').ToolbarDemo}
    />
  ),
}
export const Tooltip: Story = {
  render: () => (
    <Preview
      page="tooltip"
      load={() => require('../../../apps/landing/src/examples/ui/TooltipDemo.tsx').TooltipDemo}
    />
  ),
}
export const TraceWaterfall: Story = {
  render: () => (
    <Preview
      page="trace-waterfall"
      load={() =>
        require('../../../apps/landing/src/examples/ui/TraceWaterfallDemo.tsx').TraceWaterfallDemo
      }
    />
  ),
}
export const Tree: Story = {
  render: () => (
    <Preview
      page="tree"
      load={() => require('../../../apps/landing/src/examples/ui/TreeDemo.tsx').TreeDemo}
    />
  ),
}
export const WindowedTable: Story = {
  render: () => (
    <Preview
      page="windowed-table"
      load={() =>
        require('../../../apps/landing/src/examples/ui/WindowedTableDemo.tsx').WindowedTableDemo
      }
    />
  ),
}
