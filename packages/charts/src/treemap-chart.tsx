import type { Built, ChartKit, TreemapChartProps } from './charts.tsx'
import { seriesColor } from './palette.ts'
import { treemapChartModel, treemapSeries, treeStep } from './treemap.ts'

// A treemap is its nodes' values and, as a second series in the same
// table, each one's share of its group, as a funnel reads its stages. Its
// keys move among a node's siblings, and Enter and Escape between levels.
const treemap = ({
  value,
  colors,
  childrenKey,
  rootLabel,
  ...props
}: TreemapChartProps): Built => ({
  props: { ...props, series: treemapSeries(value) },
  colors,
  model: (width, theme) =>
    treemapChartModel({ ...props, value, childrenKey, rootLabel, width }, (tone) =>
      seriesColor(tone, colors?.[tone], theme.palette),
    ),
  step: (model, key, active) => (model.tree ? treeStep(model.tree, key, active) : undefined),
})

export function treemapChart({ Chart }: ChartKit) {
  return function TreemapChart(props: TreemapChartProps) {
    return <Chart input={props} build={treemap} />
  }
}
