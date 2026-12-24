import {
  Checkbox,
  nextTableSort,
  SortButton,
  type TableSort,
  useRowSelection,
  WindowedTable,
} from '@hozo/patterns'
import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'

const DATA = Array.from({ length: 300 }, (_, index) => ({
  id: `Order ${index}`,
  total: (index * 37) % 300,
}))
const say = (text: string) => console.info(`[tb] ${text}`)

function Box({
  name,
  ...box
}: {
  name: string
  checked: boolean | 'mixed'
  disabled: boolean
  onCheckedChange: () => void
}) {
  useEffect(() => {
    if (Number(name.slice(6)) > 12) return
    say(`mounted ${name}`)
    return () => say(`unmounted ${name}`)
  }, [name])
  return (
    <View onFocusCapture={() => say(`focus ${name}`)} onBlurCapture={() => say(`blur ${name}`)}>
    <Checkbox
      {...box}
      accessibilityLabel={name}
      className="h-10 w-10 border-2 border-slate-400 bg-white aria-checked:bg-blue-600 focus:border-red-600"
    />
    </View>
  )
}

export default function App() {
  const [sort, setSort] = useState<TableSort<'total'> | null>(null)
  const rows = useMemo(
    () =>
      sort
        ? [...DATA].sort(
            (a, b) => (a.total - b.total) * (sort.direction === 'ascending' ? 1 : -1),
          )
        : DATA,
    [sort],
  )
  const selection = useRowSelection({
    rows: rows.map(({ id }) => ({ value: id })),
    onValueChange: (value) => say(`chosen ${value.length}: ${value.slice(0, 4).join(', ')}`),
  })
  return (
    <View
      style={{ flex: 1, paddingTop: 80, paddingHorizontal: 20, gap: 16, backgroundColor: '#fff' }}
    >
      <Text>Table probe</Text>
      <WindowedTable
        data={rows}
        getRowKey={(row) => row.id}
        rowHeight={40}
        maxHeight={400}
        accessibilityLabel="Orders"
        columns={[
          {
            key: 'pick',
            header: 'Select all orders',
            width: 40,
            getText: (row) => row.id,
            renderHeader: (header) => <Box {...selection.all} name={header} />,
            renderControl: (text, row) => <Box {...selection.row(row.id)} name={text} />,
          },
          { key: 'id', header: 'Order', width: 120, getText: (row) => row.id },
          {
            key: 'total',
            header: 'Total',
            width: 120,
            sort: sort?.direction,
            getText: (row) => `$${row.total}`,
            renderHeader: (header) => (
              <SortButton
                direction={sort?.direction}
                className="h-10 w-full bg-slate-100 focus:bg-red-200"
                onPress={() => {
                  const next = nextTableSort(sort, 'total')
                  say(`sort ${next.direction}`)
                  setSort(next)
                }}
              >
                {header}
              </SortButton>
            ),
          },
        ]}
      />
    </View>
  )
}
