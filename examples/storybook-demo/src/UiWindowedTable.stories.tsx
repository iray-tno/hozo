// `@hozo/ui`'s WindowedTable (#3024): `Table`'s look, sorting and row selection
// on a table that scrolls inside its own height.

import { View } from '@hozo/primitives'
import { type TableSort, useRowSelection, WindowedTable } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

const FILES = Array.from({ length: 16 }, (_, index) => ({
  name: `File ${index + 1}`,
  size: 10 + ((index * 7) % 60),
}))
type File = (typeof FILES)[number]

const COLUMNS = [
  { key: 'name', header: 'Name', width: 160, getText: (file: File) => file.name },
  {
    key: 'size',
    header: 'Size',
    width: 110,
    align: 'end',
    sortable: true,
    getText: (file: File) => `${file.size} kB`,
  },
] as const

const getRowKey = (file: File) => file.name

function Files() {
  const [sort, setSort] = useState<TableSort<'name' | 'size'> | null>({
    column: 'size',
    direction: 'ascending',
  })
  const files = [...FILES].sort(
    (a, b) => (a.size - b.size) * (sort?.direction === 'descending' ? -1 : 1),
  )
  const selection = useRowSelection({
    rows: files.map(({ name }) => ({ value: name, disabled: name === 'File 7' })),
    defaultValue: ['File 1'],
  })
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <WindowedTable
        accessibilityLabel="Files"
        data={files}
        getRowKey={getRowKey}
        columns={COLUMNS}
        maxHeight={280}
        sort={sort}
        onSortChange={setSort}
        selection={{ ...selection, label: 'Select all files', getRowLabel: getRowKey }}
      />
    </View>
  )
}

const meta = {
  title: 'UI/Windowed Table',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Files /> }
