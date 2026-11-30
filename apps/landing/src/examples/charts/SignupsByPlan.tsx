import { AreaChart } from '@hozo/charts'

const signups = [
  { month: 'Jan', free: 36, paid: 12 },
  { month: 'Feb', free: 48, paid: 18 },
  { month: 'Mar', free: 54, paid: 24 },
]

export function SignupsByPlan() {
  return (
    <AreaChart
      accessibilityLabel="Monthly sign-ups by plan"
      data={signups}
      x={{ key: 'month', label: 'Month' }}
      series={[
        { key: 'free', label: 'Free' },
        { key: 'paid', label: 'Paid' },
      ]}
      stacked
      height={240}
    />
  )
}
