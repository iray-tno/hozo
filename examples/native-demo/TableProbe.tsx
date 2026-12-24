import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHeader,
  TableRow,
  TableSelectCell,
  TableSelectHead,
  type TableSort,
  TableSortHead,
  useRowSelection,
} from '@hozo/ui'
import { useState } from 'react'
import { Text, View } from 'react-native'

const DATA = [
  { id: 'INV-201', customer: 'Marlow', amount: 420 },
  { id: 'INV-202', customer: 'Atelier', amount: 1280 },
  { id: 'INV-203', customer: 'Field', amount: 95 },
]

export default function App() {
  const [sort, setSort] = useState<TableSort<'customer' | 'amount'> | null>(null)
  const rows = sort
    ? [...DATA].sort(
        (a, b) =>
          (sort.column === 'amount' ? a.amount - b.amount : a.customer < b.customer ? -1 : 1) *
          (sort.direction === 'ascending' ? 1 : -1),
      )
    : DATA
  const selection = useRowSelection({
    rows: rows.map(({ id }) => ({ value: id })),
    onValueChange: (value) => console.info(`[tb] chosen ${value.join(' ')}`),
  })
  return (
    <View
      style={{ flex: 1, paddingTop: 80, paddingHorizontal: 20, gap: 16, backgroundColor: '#fff' }}
    >
      <Text>Table probe</Text>
      <Table>
        <TableCaption>Unpaid invoices</TableCaption>
        <TableHeader>
          <TableRow>
            <TableSelectHead {...selection.all} label="Select all invoices" />
            <TableSortHead
              column="customer"
              sort={sort}
              onSortChange={(next) => {
                console.info(`[tb] sort ${next.column} ${next.direction}`)
                setSort(next)
              }}
            >
              Customer
            </TableSortHead>
            <TableSortHead column="amount" sort={sort} onSortChange={(next) => { console.info(`[tb] sort ${next.column} ${next.direction}`); setSort(next) }} align="end">
              Amount
            </TableSortHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableSelectCell {...selection.row(row.id)} label={row.id} />
              <TableCell>{row.customer}</TableCell>
              <TableCell align="end">{`$${row.amount}`}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </View>
  )
}
