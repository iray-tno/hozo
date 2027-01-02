import type { Meta, StoryObj } from '@storybook/react-native'
import { Preview } from './Preview'

const meta = { title: 'Components/Layout and content' } satisfies Meta
export default meta
type Story = StoryObj

export const Accordion: Story = {
  render: () => (
    <Preview
      page="accordion"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/AccordionDemo.tsx').AccordionDemo
      }
    />
  ),
}
export const AudioWaveform: Story = {
  render: () => (
    <Preview
      page="audio-waveform"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/AudioWaveformDemo.tsx').AudioWaveformDemo
      }
    />
  ),
}
export const Avatar: Story = {
  render: () => (
    <Preview
      page="avatar"
      load={() => require('../../../../apps/landing/src/examples/ui/AvatarDemo.tsx').AvatarDemo}
    />
  ),
}
export const Card: Story = {
  render: () => (
    <Preview
      page="card"
      load={() => require('../../../../apps/landing/src/examples/ui/CardDemo.tsx').CardDemo}
    />
  ),
}
export const Carousel: Story = {
  render: () => (
    <Preview
      page="carousel"
      load={() => require('../../../../apps/landing/src/examples/ui/CarouselDemo.tsx').CarouselDemo}
    />
  ),
}
export const Chip: Story = {
  render: () => (
    <Preview
      page="chip"
      load={() => require('../../../../apps/landing/src/examples/ui/ChipDemo.tsx').ChipDemo}
    />
  ),
}
export const CodeBlock: Story = {
  render: () => (
    <Preview
      page="code-block"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/CodeBlockDemo.tsx').CodeBlockDemo
      }
    />
  ),
}
export const CodeDiff: Story = {
  render: () => (
    <Preview
      page="code-diff"
      load={() => require('../../../../apps/landing/src/examples/ui/CodeDiffDemo.tsx').CodeDiffDemo}
    />
  ),
}
export const DataGrid: Story = {
  render: () => (
    <Preview
      page="data-grid"
      load={() => require('../../../../apps/landing/src/examples/ui/DataGridDemo.tsx').DataGridDemo}
    />
  ),
}
export const GanttChart: Story = {
  render: () => (
    <Preview
      page="gantt-chart"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/GanttChartDemo.tsx').GanttChartDemo
      }
    />
  ),
}
export const ImageAnnotator: Story = {
  render: () => (
    <Preview
      page="image-annotator"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/ImageAnnotatorDemo.tsx')
          .ImageAnnotatorDemo
      }
    />
  ),
}
export const Markdown: Story = {
  render: () => (
    <Preview
      page="markdown"
      load={() => require('../../../../apps/landing/src/examples/ui/MarkdownDemo.tsx').MarkdownDemo}
    />
  ),
}
export const ResizablePane: Story = {
  render: () => (
    <Preview
      page="resizable-pane"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/ResizablePaneDemo.tsx').ResizablePaneDemo
      }
    />
  ),
}
export const ResourceScheduler: Story = {
  render: () => (
    <Preview
      page="resource-scheduler"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/ResourceSchedulerDemo.tsx')
          .ResourceSchedulerDemo
      }
    />
  ),
}
export const Separator: Story = {
  render: () => (
    <Preview
      page="separator"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/SeparatorDemo.tsx').SeparatorDemo
      }
    />
  ),
}
export const Stack: Story = {
  render: () => (
    <Preview
      page="stack"
      load={() => require('../../../../apps/landing/src/examples/ui/StackDemo.tsx').StackDemo}
    />
  ),
}
export const Table: Story = {
  render: () => (
    <Preview
      page="table"
      load={() => require('../../../../apps/landing/src/examples/ui/TableDemo.tsx').TableDemo}
    />
  ),
}
export const TraceWaterfall: Story = {
  render: () => (
    <Preview
      page="trace-waterfall"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/TraceWaterfallDemo.tsx')
          .TraceWaterfallDemo
      }
    />
  ),
}
export const Tree: Story = {
  render: () => (
    <Preview
      page="tree"
      load={() => require('../../../../apps/landing/src/examples/ui/TreeDemo.tsx').TreeDemo}
    />
  ),
}
export const WindowedTable: Story = {
  render: () => (
    <Preview
      page="windowed-table"
      load={() =>
        require('../../../../apps/landing/src/examples/ui/WindowedTableDemo.tsx').WindowedTableDemo
      }
    />
  ),
}
