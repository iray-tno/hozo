import { DonutChart, PieChart } from '@hozo/charts'

const channels = [
  { channel: 'Search', visits: 430 },
  { channel: 'Direct', visits: 320 },
  { channel: 'Referral', visits: 190 },
]
const props = {
  data: channels,
  x: { key: 'channel', label: 'Channel' },
  value: { key: 'visits', label: 'Visits' },
  height: 240,
}

export function TrafficPie() {
  return <PieChart {...props} accessibilityLabel="Traffic share by channel (pie)" />
}

export function TrafficDonut() {
  return <DonutChart {...props} accessibilityLabel="Traffic share by channel (donut)" />
}
