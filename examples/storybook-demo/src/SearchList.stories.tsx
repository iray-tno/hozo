import { Paragraph } from '@hozo/core'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { SearchListScreen } from './screens/search-list'

// Filtering changes the position of both matching rows. Neither the label
// nor the index in the visible list identifies the selected record.
const rows = [
  { id: 'garden', label: 'Garden' },
  { id: 'north', label: 'Library' },
  { id: 'station', label: 'Station' },
  { id: 'south', label: 'Library' },
]

function SearchListExample() {
  const [selected, setSelected] = useState('')
  return (
    <>
      <SearchListScreen rows={rows} onSelect={setSelected} />
      {selected ? <Paragraph>Selected: {selected}</Paragraph> : null}
    </>
  )
}

const meta = {
  title: 'Screens/Search list',
  component: SearchListExample,
} satisfies Meta<typeof SearchListExample>

export default meta
export const Default: StoryObj<typeof meta> = {}
