import { FunnelChart } from '@hozo/charts'

export function SignupFunnel() {
  return (
    <FunnelChart
      accessibilityLabel="Visitors progressing through sign-up"
      data={[
        { stage: 'Visited', people: 1000 },
        { stage: 'Started', people: 300 },
        { stage: 'Completed', people: 120 },
      ]}
      x={{ key: 'stage', label: 'Stage' }}
      value={{ key: 'people', label: 'People' }}
      height={240}
    />
  )
}
