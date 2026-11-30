import { BarChart } from '@hozo/charts'

const revenue = [
  { month: 'Jan', online: 120, store: 80 },
  { month: 'Feb', online: 200, store: null },
  { month: 'Mar', online: 90, store: 60 },
]

const series = [
  { key: 'online', label: 'Online' },
  { key: 'store', label: 'In store' },
]

export function MonthlyRevenue() {
  return (
    <BarChart
      accessibilityLabel="Monthly revenue by channel"
      data={revenue}
      x={{ key: 'month', label: 'Month' }}
      y={{ label: 'Revenue', format: (value) => `$${value}` }}
      series={series}
      height={240}
      showTable
    />
  )
}
