import type { Built, ChartKit, PieChartProps } from './charts.tsx'
import { pieChartModel, shareFormat } from './pie.ts'

// A pie is one series whose values are also read as shares of the
// whole, so the table, the summary and the sentence say "$120 (40%)".
const pie = ({ value, colors, innerRadius, ...props }: PieChartProps): Built => ({
  props: {
    ...props,
    series: [{ key: value.key, label: value.label }],
    y: { format: shareFormat(props.data, value.key, value.format) },
  },
  colors,
  model: (width) => pieChartModel({ ...props, value, innerRadius, width }),
})

export function pieChart({ Chart }: ChartKit) {
  return function PieChart(props: PieChartProps) {
    return <Chart input={props} build={pie} />
  }
}

export function donutChart({ Chart }: ChartKit) {
  return function DonutChart({ innerRadius = 0.6, ...props }: PieChartProps) {
    return <Chart input={{ ...props, innerRadius }} build={pie} />
  }
}
