import { kit } from './chart-kit.native.tsx'
import { donutChart, pieChart } from './pie-chart.tsx'

export const PieChart = pieChart(kit)
export const DonutChart = donutChart(kit)
