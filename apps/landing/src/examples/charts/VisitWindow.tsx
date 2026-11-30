import { type BrushRange, LineChart } from '@hozo/charts'
import { useState } from 'react'

const visits = [
  { day: 'Mon', count: 42 },
  { day: 'Tue', count: 63 },
  { day: 'Wed', count: 49 },
  { day: 'Thu', count: 69 },
  { day: 'Fri', count: 79 },
]

export function VisitWindow() {
  const [range, setRange] = useState<BrushRange>({ start: 1, end: 3 })
  return (
    <LineChart
      accessibilityLabel="Visits in the selected day range"
      data={visits}
      x={{ key: 'day' }}
      series={[{ key: 'count', label: 'Visits' }]}
      brush={{ range, onRangeChange: setRange }}
      height={220}
    />
  )
}
