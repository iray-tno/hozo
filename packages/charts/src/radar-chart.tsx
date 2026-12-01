import type { Built, ChartKit, RadarChartProps } from './charts.tsx'
import { radarChartModel } from './radar.ts'

// A radar reads as a line chart does, one row per spoke, clockwise from
// twelve o'clock, so the arrow keys go round it in the table's order.
const radar = ({ points, ...props }: RadarChartProps): Built => ({
  props,
  points,
  model: (width) => radarChartModel({ ...props, width }),
})

export function radarChart({ Chart }: ChartKit) {
  return function RadarChart(props: RadarChartProps) {
    return <Chart input={props} build={radar} />
  }
}
