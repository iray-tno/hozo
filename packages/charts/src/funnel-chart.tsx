import type { Built, ChartKit, FunnelChartProps } from './charts.tsx'
import { funnelChartModel, funnelSeries } from './funnel.ts'

// A funnel is the stage counts and, as a second series in the same table,
// what each stage kept of the one before, each read in its own format.
const funnel = ({ value, ...props }: FunnelChartProps): Built => ({
  props: { ...props, series: funnelSeries(value) },
  model: (width) => funnelChartModel({ ...props, value, width }),
})

export function funnelChart({ Chart }: ChartKit) {
  return function FunnelChart(props: FunnelChartProps) {
    return <Chart input={props} build={funnel} />
  }
}
