import { TreemapChart } from '@hozo/charts'

export function TeamBudget() {
  return (
    <TreemapChart
      accessibilityLabel="Budget by team"
      data={[
        {
          team: 'Hardware',
          children: [
            { team: 'Phones', budget: 420 },
            { team: 'Laptops', budget: 310 },
          ],
        },
        { team: 'Design', budget: 200 },
      ]}
      x={{ key: 'team', label: 'Team' }}
      value={{ key: 'budget', label: 'Budget', format: (value) => `$${value}` }}
      height={260}
    />
  )
}
