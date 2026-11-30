import { HeatmapChart, pivotRows } from '@hozo/charts'

const { data, columns } = pivotRows(
  [
    { day: 'Mon', hour: '09:00', visits: 18 },
    { day: 'Mon', hour: '15:00', visits: 42 },
    { day: 'Tue', hour: '09:00', visits: 25 },
  ],
  { row: 'day', column: 'hour', value: 'visits' },
)

export function VisitsByHour() {
  return (
    <HeatmapChart
      accessibilityLabel="Visits by day and hour"
      data={data}
      x={{ key: 'day', label: 'Day' }}
      columns={columns}
      value={{ label: 'Visits' }}
      height={220}
    />
  )
}
