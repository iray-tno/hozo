import { BrushBox } from './brush-box.native.tsx'
import { ChartBox } from './chart-box.native.tsx'
import { createCharts } from './charts.tsx'
import { useSystemScheme } from './color-scheme.native.ts'
import { useReducedMotion } from './reduced-motion.native.ts'
import { createSparkline } from './sparkline.tsx'

export const {
  BarChart,
  LineChart,
  AreaChart,
  ComposedChart,
  ScatterChart,
  PieChart,
  DonutChart,
  FunnelChart,
  TreemapChart,
  SankeyChart,
  HeatmapChart,
  RadarChart,
  RadialBarChart,
} = createCharts(ChartBox, useSystemScheme, useReducedMotion, BrushBox)
// react-native-svg takes the name as a view prop; the view must also be one element.
export const Sparkline = createSparkline(
  { accessible: true, accessibilityRole: 'image' },
  useSystemScheme,
)
export { datumSentence, datumTitle, nextDatum } from './active.ts'
export {
  type BrushModel,
  type BrushRange,
  brushModel,
  clampRange,
  dragTo,
  grabAt,
  moveEnd,
  rangeNote,
} from './brush.ts'
export type {
  AreaChartProps,
  BarChartProps,
  BrushBoxComponentProps,
  BrushOptions,
  ComposedChartProps,
  FunnelChartProps,
  HeatmapChartProps,
  LineChartProps,
  PieChartProps,
  RadarChartProps,
  RadialBarChartProps,
  SankeyChartProps,
  ScatterChartProps,
  TreemapChartProps,
} from './charts.tsx'
export {
  type Funnel,
  type FunnelChartInput,
  type FunnelLabel,
  type FunnelModel,
  type FunnelValue,
  funnelChartModel,
  KEPT_LABEL,
  keptFractions,
} from './funnel.ts'
export {
  cellLevel,
  type Grid,
  gridStep,
  type HeatmapChartInput,
  type HeatmapColumn,
  type HeatmapModel,
  type HeatmapValue,
  heatmapChartModel,
  type PivotFields,
  pivotRows,
} from './heatmap.ts'
export {
  type AreaChartInput,
  alignedSteps,
  areaChartModel,
  areaPath,
  BAR_MAX,
  type BarChartInput,
  type BarEnd,
  type BarShape,
  barChartModel,
  barPath,
  type ChartInput,
  type ChartModel,
  type ChartSeries,
  type ChartXAxis,
  type ChartYAxis,
  type ComposedChartInput,
  type ComposedSeries,
  type Curve,
  composedChartModel,
  type EndLabel,
  estimateTextWidth,
  type LegendKey,
  type LineChartInput,
  lineChartModel,
  linePath,
  type Margin,
  type Mark,
  rowValue,
  spreadLabels,
  type Tick,
} from './model.ts'
export { NO_VALUE } from './no-value.ts'
export { DEFAULT_PALETTE, seriesColor } from './palette.ts'
export {
  arcPath,
  type PieChartInput,
  type PieModel,
  type PieValue,
  pieChartModel,
  shareFormat,
} from './pie.ts'
export {
  type Radar,
  type RadarChartInput,
  type RadarLabel,
  type RadarModel,
  radarChartModel,
  radarPath,
} from './radar.ts'
export {
  type RadialBar,
  type RadialBarChartInput,
  type RadialBarModel,
  radialBarChartModel,
  SWEEP,
  sweepPath,
} from './radial-bar.ts'
export {
  FLOW_OPACITY,
  flowPath,
  NODE_WIDTH,
  SANKEY_SHARE_LABEL,
  type Sankey,
  type SankeyChartInput,
  type SankeyLabel,
  type SankeyModel,
  type SankeyNode,
  type SankeyValue,
  sankeyChartModel,
  sankeySeries,
} from './sankey.ts'
export {
  type BandOptions,
  type BandScale,
  bandScale,
  type LinearScale,
  linearScale,
  niceDomain,
  pointScale,
  type Range,
  tickIncrement,
  ticks,
} from './scale.ts'
export {
  type ScatterChartInput,
  type ScatterName,
  type ScatterXAxis,
  scatterChartModel,
} from './scatter.ts'
export {
  type SparklineInput,
  type SparklineModel,
  type SparklineProps,
  sparklineModel,
  sparklineSummary,
} from './sparkline.tsx'
export { chartSummary, TABLE_ROW_LIMIT } from './summary.ts'
export { ChartSync, type ChartSyncProps } from './sync.tsx'
export {
  dashOf,
  TEXTURE_OPACITY,
  TEXTURE_SIZE,
  TEXTURES,
  type Texture,
  textureOf,
} from './texture.ts'
export {
  type ChartPalette,
  type ChartTheme,
  ChartThemeProvider,
  type ChartThemeProviderProps,
  type ColorScheme,
  DEFAULT_THEME,
  mergeTheme,
  type ResolvedChartTheme,
  resolveTheme,
} from './theme.tsx'
export type { TimeZone } from './time.ts'
export {
  labelInk,
  type Rect,
  SHARE_LABEL,
  squarify,
  type Tree,
  type TreeLabel,
  type TreemapChartInput,
  type TreemapModel,
  type TreemapValue,
  treemapChartModel,
  treeStep,
} from './treemap.ts'
