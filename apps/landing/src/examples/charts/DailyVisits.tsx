import { LineChart } from '@hozo/charts'

const visits = [
  { day: 'Mon', total: 40 },
  { day: 'Tue', total: null },
  { day: 'Wed', total: 56 },
  { day: 'Thu', total: 61 },
]

export function DailyVisits() {
  return (
    <LineChart
      accessibilityLabel="Visits by day"
      data={visits}
      x={{ key: 'day', label: 'Day' }}
      series={[{ key: 'total', label: 'Visits' }]}
      points
      height={220}
    />
  )
}
