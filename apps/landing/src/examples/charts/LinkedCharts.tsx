import { BarChart, ChartSync, LineChart } from '@hozo/charts'

const orders = [
  { month: 'Jan', count: 72 },
  { month: 'Feb', count: 80 },
  { month: 'Mar', count: 65 },
]
const wait = [
  { month: 'Jan', minutes: 36 },
  { month: 'Mar', minutes: 27 },
]

export function LinkedCharts() {
  return (
    <ChartSync>
      <BarChart
        accessibilityLabel="Orders by month"
        data={orders}
        x={{ key: 'month' }}
        series={[{ key: 'count', label: 'Orders' }]}
        height={190}
      />
      <LineChart
        accessibilityLabel="Wait time by month"
        data={wait}
        x={{ key: 'month' }}
        y={{ format: (value) => `${value} min` }}
        series={[{ key: 'minutes', label: 'Wait' }]}
        height={190}
      />
    </ChartSync>
  )
}
