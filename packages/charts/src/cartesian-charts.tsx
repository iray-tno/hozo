// Bar, Line, Area and Composed: the charts on an x and a y axis, laid out
// by the shared model. Each is made from a platform's kit by its own
// factory, so an entry builds only the charts a bundle keeps (#2482).

import type {
  AreaChartProps,
  BarChartProps,
  ChartKit,
  ComposedChartProps,
  LineChartProps,
} from './charts.tsx'
import {
  areaChartModel,
  barChartModel,
  composedChartModel,
  defaultFormat,
  lineChartModel,
} from './model.ts'

export function barChart(kit: ChartKit) {
  return kit.brushable<BarChartProps>(({ stacked, horizontal, ...props }) => ({
    props,
    model: (width, theme) =>
      barChartModel({ ...props, stacked, horizontal, width, bar: theme.bar }),
  }))
}

export function lineChart(kit: ChartKit) {
  return kit.brushable<LineChartProps>(({ points, ...props }) => ({
    props,
    points,
    model: (width) => lineChartModel({ ...props, width }),
  }))
}

export function areaChart(kit: ChartKit) {
  return kit.brushable<AreaChartProps>(({ points, stacked, ...props }) => ({
    props,
    points,
    model: (width) => areaChartModel({ ...props, stacked, width }),
  }))
}

// A right-axis series is read in the right axis' format, in the table,
// the tooltip, the sentence and the summary, unless it names its own.
export function composedChart(kit: ChartKit) {
  return kit.brushable<ComposedChartProps>(({ points, ...props }) => ({
    props: {
      ...props,
      // Not in the left axis' format, which may be another unit altogether.
      series: props.series.map((entry) =>
        entry.axis === 'right'
          ? { ...entry, format: entry.format ?? props.y2?.format ?? defaultFormat }
          : entry,
      ),
    },
    points,
    model: (width, theme) => composedChartModel({ ...props, width, bar: theme.bar }),
  }))
}
