import { Text, View } from '@hozo/core'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSelectCell,
  TableSelectHead,
  type TableSort,
  TableSortHead,
  useRowSelection,
} from '@hozo/ui'
import { useState } from 'react'

const INVOICES = [
  { id: 'INV-201', customer: 'Marlow & Sons', amount: 420 },
  { id: 'INV-202', customer: 'Atelier Brun', amount: 1280 },
  { id: 'INV-203', customer: 'Field Notes', amount: 95 },
]

type Column = 'customer' | 'amount'

export function TableSortDemo() {
  const [sort, setSort] = useState<TableSort<Column> | null>(null)
  const invoices = sort
    ? [...INVOICES].sort((a, b) => {
        const order =
          sort.column === 'amount' ? a.amount - b.amount : a.customer.localeCompare(b.customer)
        return sort.direction === 'ascending' ? order : -order
      })
    : INVOICES
  const selection = useRowSelection({ rows: invoices.map(({ id }) => ({ value: id })) })
  return (
    <View className="flex-col gap-3">
      <Table className="w-full">
        <TableCaption>Unpaid invoices</TableCaption>
        <TableHeader>
          <TableRow>
            <TableSelectHead {...selection.all} label="Select all invoices" />
            <TableHead>Number</TableHead>
            <TableSortHead column="customer" sort={sort} onSortChange={setSort}>
              Customer
            </TableSortHead>
            <TableSortHead column="amount" sort={sort} onSortChange={setSort} align="end">
              Amount
            </TableSortHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow key={invoice.id}>
              <TableSelectCell {...selection.row(invoice.id)} label={invoice.id} />
              <TableCell>{invoice.id}</TableCell>
              <TableCell>{invoice.customer}</TableCell>
              <TableCell align="end">{`$${invoice.amount}`}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Text className="text-sm text-hozo-text-muted">{`${selection.value.length} selected`}</Text>
    </View>
  )
}
