import { ComposedChart } from '@hozo/charts'

const deliveries = [
  { week: 'Week 1', orders: 64, target: 72 },
  { week: 'Week 2', orders: 79, target: 76 },
  { week: 'Week 3', orders: 81, target: 80 },
]

export function DeliveriesAgainstTarget() {
  return (
    <ComposedChart
      accessibilityLabel="Weekly orders against target"
      data={deliveries}
      x={{ key: 'week' }}
      series={[
        { key: 'orders', label: 'Orders' },
        { key: 'target', label: 'Target', type: 'line' },
      ]}
      height={240}
    />
  )
}
