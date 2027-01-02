import { BarChart, CandlestickChart, ChartSync } from '@hozo/charts'

const days = [
  { date: '2026-09-03', open: 182, high: 187, low: 180, close: 185, volume: 9100 },
  { date: '2026-09-04', open: 185, high: 188, low: 181, close: 183, volume: 12400 },
  { date: '2026-09-07', open: 183, high: 192, low: 182, close: 190, volume: 16800 },
  { date: '2026-09-08', open: 190, high: 193, low: 187, close: 190, volume: 8700 },
  { date: '2026-09-09', open: 190, high: 191, low: 184, close: 186, volume: 11200 },
]
const date = { key: 'date', label: 'Date', type: 'time' } as const
const margin = { left: 56, right: 12 }

export function PriceAndVolume() {
  return (
    <ChartSync>
      <CandlestickChart
        accessibilityLabel="Daily price"
        data={days}
        x={date}
        y={{ format: (value) => `$${value}` }}
        margin={margin}
        height={220}
      />
      <BarChart
        accessibilityLabel="Daily volume"
        data={days}
        x={date}
        y={{ format: (value) => value.toLocaleString('en-US') }}
        series={[{ key: 'volume', label: 'Volume' }]}
        margin={margin}
        height={120}
      />
    </ChartSync>
  )
}
