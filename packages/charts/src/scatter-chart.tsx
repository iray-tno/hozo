import type { Built, ChartKit, ScatterChartProps } from './charts.tsx'
import { scatterChartModel } from './scatter.ts'

// The table's first column is the point's name, or its x value when
// there is none; the model adds an x column after a name.
const scatter = ({ x, name, ...props }: ScatterChartProps): Built => ({
  props: {
    ...props,
    x: { key: name?.key ?? x.key, label: name ? (name.label ?? 'Name') : x.label },
  },
  points: true,
  model: (width) => scatterChartModel({ ...props, x, name, width }),
})

export function scatterChart({ Chart }: ChartKit) {
  return function ScatterChart(props: ScatterChartProps) {
    return <Chart input={props} build={scatter} />
  }
}
