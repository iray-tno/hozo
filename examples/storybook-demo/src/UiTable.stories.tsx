// `@hozo/ui`'s Table (#2657): a caption, scoped column headers, and amounts
// lined up at the end of the line. A reader hears the table's name, its size,
// and each cell's place in it.

import { View } from '@hozo/primitives'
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
import type { Meta, StoryObj } from '@storybook/react-vite'

function Order() {
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <Table>
        <TableCaption>Your order</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Item</TableHead>
            <TableHead scope="col" align="end">
              Price
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Green tea</TableCell>
            <TableCell align="end">$8.00</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Mochi</TableCell>
            <TableCell align="end">$6.75</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell>Total</TableCell>
            <TableCell align="end">$14.75</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </View>
  )
}

const meta = {
  title: 'UI/Table',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Order /> }
