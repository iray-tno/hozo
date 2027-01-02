import { useReducedMotion } from '@hozo/behaviors'
import { BrushBox } from './brush-box.tsx'
import { candlestickChart } from './candlestick-chart.tsx'
import { areaChart, barChart, composedChart, lineChart } from './cartesian-charts.tsx'
import { ChartBox } from './chart-box.tsx'
import { createChartKit } from './charts.tsx'
import { useSystemScheme } from './color-scheme.ts'
import { funnelChart } from './funnel-chart.tsx'
import { heatmapChart } from './heatmap-chart.tsx'
import { donutChart, pieChart } from './pie-chart.tsx'
import { radarChart } from './radar-chart.tsx'
import { radialBarChart } from './radial-bar-chart.tsx'
import { sankeyChart } from './sankey-chart.tsx'
import { scatterChart } from './scatter-chart.tsx'
import { createSparkline } from './sparkline.tsx'
import { treemapChart } from './treemap-chart.tsx'

// Each chart is its own pure call, not one call that makes them all: a
// bundler drops a call whose result nothing uses only when it is marked
// pure and stands alone, so an app that draws one chart carries that
// chart's layout and not the others' (#2482).
const kit = /* @__PURE__ */ createChartKit(ChartBox, useSystemScheme, useReducedMotion, BrushBox)
export const BarChart = /* @__PURE__ */ barChart(kit)
export const LineChart = /* @__PURE__ */ lineChart(kit)
export const AreaChart = /* @__PURE__ */ areaChart(kit)
export const ComposedChart = /* @__PURE__ */ composedChart(kit)
export const CandlestickChart = /* @__PURE__ */ candlestickChart(kit)
export const ScatterChart = /* @__PURE__ */ scatterChart(kit)
export const PieChart = /* @__PURE__ */ pieChart(kit)
export const DonutChart = /* @__PURE__ */ donutChart(kit)
export const FunnelChart = /* @__PURE__ */ funnelChart(kit)
export const TreemapChart = /* @__PURE__ */ treemapChart(kit)
export const SankeyChart = /* @__PURE__ */ sankeyChart(kit)
export const HeatmapChart = /* @__PURE__ */ heatmapChart(kit)
export const RadarChart = /* @__PURE__ */ radarChart(kit)
export const RadialBarChart = /* @__PURE__ */ radialBarChart(kit)
// The root's own name makes it one image on Web.
export const Sparkline = /* @__PURE__ */ createSparkline({}, useSystemScheme)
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
export {
  type CandlePrice,
  type CandlePrices,
  type Candles,
  type CandlestickChartInput,
  type CandlestickModel,
  candleSeries,
  candlestickChartModel,
} from './candlestick.ts'
export type {
  AreaChartProps,
  BarChartProps,
  BrushBoxComponentProps,
  BrushOptions,
  CandlestickChartProps,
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
