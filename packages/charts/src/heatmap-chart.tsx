import type { Built, ChartKit, HeatmapChartProps } from './charts.tsx'
import { gridStep, heatmapChartModel, heatmapSeries } from './heatmap.ts'

// A heatmap is read a cell at a time, "Tue, 14:00. Visits: 42.", and its
// table is the grid: a row per row, a column per column. Its keys move
// across the grid.
const heatmap = ({ columns, value, ...props }: HeatmapChartProps): Built => ({
  props: { ...props, series: heatmapSeries(value), y: { format: value.format } },
  model: (width) => heatmapChartModel({ ...props, columns, value, width }),
  step: (model, key, active) =>
    model.grid
      ? gridStep(key, active, model.grid.rows.length, model.grid.columns.length)
      : undefined,
})

export function heatmapChart({ Chart }: ChartKit) {
  return function HeatmapChart(props: HeatmapChartProps) {
    return <Chart input={props} build={heatmap} />
  }
}
