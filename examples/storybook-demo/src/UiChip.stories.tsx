// `@hozo/ui`'s Chip (#2657). A filter is a toggle a reader hears as pressed
// or not pressed; a removable entry is the entry and a remove button named
// for it, two controls side by side. A chip that is both looks chosen, or
// disabled, as a whole.

import { Text, View } from '@hozo/primitives'
import { Chip } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

function FilterRow() {
  return (
    <View className="max-w-xl w-full gap-3 bg-hozo-surface p-6">
      <Text className="text-sm font-semibold text-hozo-text">Show</Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip defaultSelected>Open now</Chip>
        <Chip defaultSelected={false}>Free delivery</Chip>
        <Chip defaultSelected={false}>Vegetarian</Chip>
        <Chip defaultSelected={false} disabled>
          Sold out
        </Chip>
      </View>
    </View>
  )
}

function TagRow() {
  const [tags, setTags] = useState(['Design', 'Accessibility', 'React Native'])
  return (
    <View className="max-w-xl w-full gap-3 bg-hozo-surface p-6">
      <Text className="text-sm font-semibold text-hozo-text">Tags</Text>
      <View className="flex-row flex-wrap gap-2">
        {tags.map((tag) => (
          <Chip key={tag} onRemove={() => setTags(tags.filter((t) => t !== tag))}>
            {tag}
          </Chip>
        ))}
      </View>
    </View>
  )
}

function SavedFilterRow() {
  const [filters, setFilters] = useState(['Near me', 'Open late', 'Quiet'])
  return (
    <View className="max-w-xl w-full gap-3 bg-hozo-surface p-6">
      <Text className="text-sm font-semibold text-hozo-text">Saved filters</Text>
      <View className="flex-row flex-wrap gap-2">
        {filters.map((filter) => (
          <Chip
            key={filter}
            defaultSelected={filter === 'Near me'}
            onRemove={() => setFilters(filters.filter((f) => f !== filter))}
          >
            {filter}
          </Chip>
        ))}
        <Chip selected disabled onRemove={() => {}}>
          Members only
        </Chip>
      </View>
    </View>
  )
}

const meta = {
  title: 'UI/Chip',
} satisfies Meta

export default meta

export const Filters: StoryObj = { render: () => <FilterRow /> }
export const Removable: StoryObj = { render: () => <TagRow /> }
export const SavedFilters: StoryObj = { render: () => <SavedFilterRow /> }
