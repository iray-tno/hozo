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
  TableSelectCell,
  TableSelectHead,
  type TableSort,
  TableSortHead,
  useRowSelection,
} from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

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

const FILES = [
  { name: 'Report', size: 48 },
  { name: 'Budget', size: 12 },
  { name: 'Archive', size: 300 },
]

function Files() {
  const [sort, setSort] = useState<TableSort<'name' | 'size'> | null>({
    column: 'size',
    direction: 'ascending',
  })
  const files = [...FILES].sort((a, b) => {
    const order = sort?.column === 'size' ? a.size - b.size : a.name.localeCompare(b.name)
    return sort?.direction === 'descending' ? -order : order
  })
  const selection = useRowSelection({
    rows: files.map(({ name }) => ({ value: name, disabled: name === 'Archive' })),
    defaultValue: ['Report'],
  })
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <Table>
        <TableCaption>Files</TableCaption>
        <TableHeader>
          <TableRow>
            <TableSelectHead {...selection.all} label="Select all files" />
            <TableSortHead column="name" sort={sort} onSortChange={setSort}>
              Name
            </TableSortHead>
            <TableSortHead column="size" sort={sort} onSortChange={setSort} align="end">
              Size
            </TableSortHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {files.map((file) => (
            <TableRow key={file.name}>
              <TableSelectCell {...selection.row(file.name)} label={file.name} />
              <TableCell>{file.name}</TableCell>
              <TableCell align="end">{`${file.size} kB`}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </View>
  )
}

const meta = {
  title: 'UI/Table',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Order /> }

export const SortAndSelect: StoryObj = { render: () => <Files /> }
