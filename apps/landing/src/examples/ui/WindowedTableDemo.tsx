import { Text, View } from '@hozo/core'
import { type TableSort, useRowSelection, WindowedTable } from '@hozo/ui'
import { useState } from 'react'

const CUSTOMERS = ['Marlow & Sons', 'Atelier Brun', 'Field Notes', 'North Pier']

const ORDERS = Array.from({ length: 200 }, (_, index) => ({
  id: `INV-${1001 + index}`,
  customer: CUSTOMERS[index % CUSTOMERS.length],
  amount: 20 + ((index * 37) % 480),
}))

type Order = (typeof ORDERS)[number]
type Column = 'id' | 'customer' | 'amount'

const COLUMNS = [
  { key: 'id', header: 'Invoice', width: 100, sortable: true, getText: (row: Order) => row.id },
  { key: 'customer', header: 'Customer', width: 140, getText: (row: Order) => row.customer },
  {
    key: 'amount',
    header: 'Amount',
    width: 110,
    align: 'end',
    sortable: true,
    getText: (row: Order) => `$${row.amount}`,
  },
] as const

const getRowKey = (row: Order) => row.id

export function WindowedTableDemo() {
  const [sort, setSort] = useState<TableSort<Column> | null>(null)
  const orders = sort
    ? [...ORDERS].sort((a, b) => {
        const order = sort.column === 'amount' ? a.amount - b.amount : a.id.localeCompare(b.id)
        return sort.direction === 'ascending' ? order : -order
      })
    : ORDERS
  const selection = useRowSelection({ rows: orders.map(({ id }) => ({ value: id })) })
  return (
    <View className="w-full flex-col gap-3">
      <WindowedTable
        accessibilityLabel="Invoices"
        data={orders}
        getRowKey={getRowKey}
        columns={COLUMNS}
        maxHeight={320}
        sort={sort}
        onSortChange={setSort}
        selection={{ ...selection, label: 'Select all invoices', getRowLabel: getRowKey }}
      />
      <Text className="text-sm text-hozo-text-muted">{`${selection.value.length} selected`}</Text>
    </View>
  )
}
