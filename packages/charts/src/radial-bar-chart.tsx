import type { Built, ChartKit, RadialBarChartProps } from './charts.tsx'
import { radialBarChartModel } from './radial-bar.ts'

// Radial bars read as bars do: a row per ring, outermost first, with
// every series on it, Down and Up stepping inward and out.
const radialBar = (props: RadialBarChartProps): Built => ({
  props,
  model: (width, theme) => radialBarChartModel({ ...props, width, bar: theme.bar }),
})

export function radialBarChart({ Chart }: ChartKit) {
  return function RadialBarChart(props: RadialBarChartProps) {
    return <Chart input={props} build={radialBar} />
  }
}
