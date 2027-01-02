// The charts of `examples/showcase/src/charts.tsx`, which the Native showcase
// draws too.

import {
  AnimationDemo,
  BarsAndLineDemo,
  BrushDemo,
  CurvesDemo,
  DefaultDemo,
  EndLabelsDemo,
  FunnelDemo,
  HeatmapDemo,
  HorizontalBarsDemo,
  ManyValuesDemo,
  PieAndDonutDemo,
  PriceAndVolumeDemo,
  RadarDemo,
  RadialBarsDemo,
  ReferenceLinesDemo,
  RightAxisDemo,
  SankeyDemo,
  ScatterDemo,
  SparklinesDemo,
  SyncedDemo,
  TexturesDemo,
  ThemingDemo,
  TimeAndLogDemo,
  TreemapDemo,
  WithTablesDemo,
} from '@hozo/example-showcase/charts'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'Data/Charts',
  component: DefaultDemo,
} satisfies Meta<typeof DefaultDemo>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithTables: Story = { render: () => <WithTablesDemo /> }
export const PieAndDonut: Story = { render: () => <PieAndDonutDemo /> }
export const Funnel: Story = { render: () => <FunnelDemo /> }
export const Treemap: Story = { render: () => <TreemapDemo /> }
export const Heatmap: Story = { render: () => <HeatmapDemo /> }
export const Sankey: Story = { render: () => <SankeyDemo /> }
export const Radar: Story = { render: () => <RadarDemo /> }
export const RadialBars: Story = { render: () => <RadialBarsDemo /> }
export const Brush: Story = { render: () => <BrushDemo /> }
export const Sparklines: Story = { render: () => <SparklinesDemo /> }
export const ManyValues: Story = { render: () => <ManyValuesDemo /> }
export const HorizontalBars: Story = { render: () => <HorizontalBarsDemo /> }
export const Scatter: Story = { render: () => <ScatterDemo /> }
export const BarsAndLine: Story = { render: () => <BarsAndLineDemo /> }
export const RightAxis: Story = { render: () => <RightAxisDemo /> }
export const ReferenceLines: Story = { render: () => <ReferenceLinesDemo /> }
export const Theming: Story = { render: () => <ThemingDemo /> }
export const Textures: Story = { render: () => <TexturesDemo /> }
export const EndLabels: Story = { render: () => <EndLabelsDemo /> }
export const Curves: Story = { render: () => <CurvesDemo /> }
export const TimeAndLog: Story = { render: () => <TimeAndLogDemo /> }
export const Synced: Story = { render: () => <SyncedDemo /> }
export const PriceAndVolume: Story = { render: () => <PriceAndVolumeDemo /> }
export const Animation: Story = { render: () => <AnimationDemo /> }
