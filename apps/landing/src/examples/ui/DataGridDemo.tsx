import { View } from '@hozo/core'
import { DataGrid, type DataGridColumn } from '@hozo/ui'

interface TierRow {
  [key: string]: string | number | boolean
  id: string
  tier: string
  seats: number
  region: string
  active: boolean
}

const columns: DataGridColumn<TierRow>[] = [
  { key: 'tier', header: 'Tier', type: 'text' },
  {
    key: 'seats',
    header: 'Seats',
    type: 'number',
    align: 'end',
    validate: (value) =>
      typeof value === 'number' && value < 1 ? 'Seats must be at least 1.' : null,
  },
  {
    key: 'region',
    header: 'Region',
    type: 'select',
    options: ['us-east', 'eu-west', 'ap-northeast'],
  },
  { key: 'active', header: 'Active', type: 'boolean' },
]

const initialRows: TierRow[] = [
  { id: 'starter', tier: 'Starter', seats: 5, region: 'us-east', active: true },
  { id: 'team', tier: 'Team', seats: 25, region: 'ap-northeast', active: true },
  { id: 'archive', tier: 'Legacy', seats: 10, region: 'eu-west', active: false },
]

export function DataGridDemo() {
  return (
    <View className="w-full max-w-2xl">
      <DataGrid title="Workspace plans" columns={columns} defaultRows={initialRows} />
    </View>
  )
}
