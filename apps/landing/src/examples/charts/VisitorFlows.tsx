import { SankeyChart } from '@hozo/charts'

export function VisitorFlows() {
  return (
    <SankeyChart
      accessibilityLabel="Where visitors went"
      data={[
        { source: 'Visit', target: 'Signup', people: 420 },
        { source: 'Visit', target: 'Left', people: 580 },
        { source: 'Signup', target: 'Paid', people: 140 },
        { source: 'Signup', target: 'Left', people: 280 },
      ]}
      value={{ key: 'people', label: 'People' }}
      height={260}
    />
  )
}
