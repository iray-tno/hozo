import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@hozo/ui'

const ITEMS = [
  { name: 'Green tea', quantity: 2, price: 4 },
  { name: 'Matcha latte', quantity: 1, price: 5.5 },
  { name: 'Mochi', quantity: 3, price: 2.25 },
]

const money = (amount: number) => `$${amount.toFixed(2)}`

export function TableDemo() {
  const total = ITEMS.reduce((sum, item) => sum + item.quantity * item.price, 0)
  const count = ITEMS.reduce((sum, item) => sum + item.quantity, 0)
  return (
    <Table>
      <TableCaption>Your order</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Item</TableHead>
          <TableHead scope="col" align="end">
            Qty
          </TableHead>
          <TableHead scope="col" align="end">
            Price
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ITEMS.map((item) => (
          <TableRow key={item.name}>
            <TableCell>{item.name}</TableCell>
            <TableCell align="end">{item.quantity}</TableCell>
            <TableCell align="end">{money(item.quantity * item.price)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell align="end">{count}</TableCell>
          <TableCell align="end">{money(total)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
}
