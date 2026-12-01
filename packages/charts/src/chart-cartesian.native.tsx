import { areaChart, barChart, composedChart, lineChart } from './cartesian-charts.tsx'
import { kit } from './chart-kit.native.tsx'

export const BarChart = barChart(kit)
export const LineChart = lineChart(kit)
export const AreaChart = areaChart(kit)
export const ComposedChart = composedChart(kit)
