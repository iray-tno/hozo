import type { Built, ChartKit, SankeyChartProps } from './charts.tsx'
import { sankeyChartModel, sankeySeries } from './sankey.ts'

// A Sankey is read a flow at a time, in the table's order: each row
// names where it leaves and where it enters, its value, and its share of
// what leaves its source.
const sankey = ({ value, source, target, nodes, ...props }: SankeyChartProps): Built => ({
  props: {
    ...props,
    x: { key: source ?? 'source', label: 'From' },
    series: sankeySeries(value),
  },
  model: (width) => sankeyChartModel({ ...props, value, source, target, nodes, width }),
})

export function sankeyChart({ Chart }: ChartKit) {
  return function SankeyChart(props: SankeyChartProps) {
    return <Chart input={props} build={sankey} />
  }
}
