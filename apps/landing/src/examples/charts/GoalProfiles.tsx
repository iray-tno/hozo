import { RadarChart, RadialBarChart } from '@hozo/charts'

const goals = [
  { goal: 'Availability', actual: 95, target: 99 },
  { goal: 'Coverage', actual: 72, target: 85 },
  { goal: 'Accessibility', actual: 88, target: 95 },
]
const axis = { domain: [0, 100] as const, format: (value: number) => `${value}%` }

export function GoalProfiles() {
  return (
    <RadarChart
      accessibilityLabel="Actual and target by goal"
      data={goals}
      x={{ key: 'goal' }}
      y={axis}
      series={[
        { key: 'actual', label: 'Actual' },
        { key: 'target', label: 'Target' },
      ]}
      points
      height={280}
    />
  )
}

export function GoalProgress() {
  return (
    <RadialBarChart
      accessibilityLabel="Percentage achieved by goal"
      data={goals}
      x={{ key: 'goal' }}
      y={axis}
      series={[{ key: 'actual', label: 'Achieved' }]}
      height={280}
    />
  )
}
