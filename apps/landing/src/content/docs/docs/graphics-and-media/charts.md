---
title: "Charts (@hozo/charts)"
description: "Build accessible charts on Web and React Native, with keyboard and touch exploration, summaries, and data tables."
---

Use `@hozo/charts` when you have **data** rather than drawing instructions.
It handles scales, axes, interaction, and what assistive technology reads.
For custom vector artwork use [SVG](../svg/); for a custom drawing scene use
[2D Canvas](../canvas/). Charts use SVG on both platforms and do not require Skia.

`@hozo/charts@0.5.1` exports `BarChart` and `LineChart`. The first example
below works with that release. The wider chart selection and the newer
large-data behavior described below are from `main`; check your installed
version before using those APIs.

## Install and draw a chart

```sh
pnpm add @hozo/charts
# In the React Native app only (Expo):
npx expo install react-native-svg
```

The Native app must declare `react-native-svg` itself (15.9.0 or later), so
the app's build can link it. Web needs no native dependency.

```tsx
import { BarChart } from '@hozo/charts'

const revenue = [
  { month: 'Jan', online: 120, store: 80 },
  { month: 'Feb', online: 200, store: null },
  { month: 'Mar', online: 90, store: 60 },
]

const series = [
  { key: 'online', label: 'Online' },
  { key: 'store', label: 'In store' },
]

export function MonthlyRevenue() {
  return (
    <BarChart
      accessibilityLabel="Monthly revenue by channel"
      data={revenue}
      x={{ key: 'month', label: 'Month' }}
      y={{ label: 'Revenue', format: (value) => `$${value}` }}
      series={series}
      height={240}
      showTable
    />
  )
}
```

The `x.key` names the category in each row; each series names a value field.
`height` is required, and the chart measures its container unless you supply
`width`. A missing or `null` value is a gap, not zero. In this example,
February has no store bar and the table says “No value”.

## Pick a chart for the question (main)

- **Compare categories:** use `BarChart`. Use `horizontal` for long labels,
  or `stacked` when the sum and its parts both matter.
- **See a trend:** use `LineChart` or `AreaChart`. Use `x.type: 'time'` and
  chronological rows to show real time intervals. `ComposedChart` overlays
  lines and bars when they need to be read together.
- **Find a relationship or a dense spot:** use `ScatterChart` for two
  numeric axes, or `HeatmapChart` for values indexed by row and column.
- **Show parts, stages, or flows:** use `PieChart` or `DonutChart` for shares,
  `TreemapChart` for nested parts, `FunnelChart` for stages, and `SankeyChart`
  for flows. `RadarChart` and `RadialBarChart` offer radial layouts.
- **Summarize in a small space:** use `Sparkline`. It exposes one image
  description, without a keyboard stop or table.

If heatmap data arrives as one record per cell, `pivotRows` produces the
table it needs. Rows and columns keep first-seen order; omitted cells stay
empty.

```tsx
import { HeatmapChart, pivotRows } from '@hozo/charts'

const { data, columns } = pivotRows(
  [
    { day: 'Mon', hour: '09:00', visits: 18 },
    { day: 'Mon', hour: '15:00', visits: 42 },
    { day: 'Tue', hour: '09:00', visits: 25 },
  ],
  { row: 'day', column: 'hour', value: 'visits' },
)

export function VisitsByHour() {
  return (
    <HeatmapChart
      accessibilityLabel="Visits by day and hour"
      data={data}
      x={{ key: 'day', label: 'Day' }}
      columns={columns}
      value={{ label: 'Visits' }}
      height={220}
    />
  )
}
```

## Accessibility and larger datasets

Give the plot a specific `accessibilityLabel`. On Web, Tab reaches the plot
as a single stop; use the arrow keys to explore its values. On Native, the
plot exposes adjustable actions to VoiceOver and TalkBack. A pointer or
touch can also pick a value. The summary and data table describe the data
without requiring the reader to interpret the SVG marks.

Use `showTable` when readers should see the values as well as the plot.
Without it, tables are visually hidden. On `main`, Native mounts the hidden
table when a screen reader is detected. The default limit on `main` is
`TABLE_ROW_LIMIT` (1,000 categories, or cells for a heatmap); above it the
chart keeps the summary and value exploration, but omits the table unless
you request it explicitly. For a large dataset, offer a filtered view or
separate data download rather than forcing a very large table onto the screen.

See the [package reference](https://github.com/iray-tno/hozo/tree/main/packages/charts#readme)
for full props, theming, synchronized charts, and range selection, and the
[scale measurements](https://github.com/iray-tno/hozo/blob/main/docs/measurements/charts-scale.md)
for tested device configurations and results.
