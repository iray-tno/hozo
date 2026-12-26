import { Heading, View } from '@hozo/core'
import { Alert, Button, SearchInput } from '@hozo/ui'
import { useState } from 'react'
import { Page } from './page'

export interface SearchListScreenProps {
  rows: readonly { id: string; label: string }[]
  onSelect: (id: string) => void
  /** Height of the navigation header above the Native screen. */
  top?: number
}

export function SearchListScreen({ rows, onSelect, top }: SearchListScreenProps) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = term ? rows.filter((row) => row.label.toLowerCase().includes(term)) : rows
  const count = matches.length

  return (
    <Page top={top}>
      <View className="flex-1 bg-hozo-surface">
        <View className="w-full max-w-lg self-center gap-4 p-6">
          <Heading level={1} className="text-2xl font-bold text-hozo-text-body">
            Search
          </Heading>
          <SearchInput
            accessibilityLabel="Search items"
            placeholder="Search items"
            autoCapitalize="none"
            value={query}
            onValueChange={setQuery}
          />
          <Alert live="polite">
            {count === 0
              ? '0 results. Try another search.'
              : count === 1
                ? '1 result'
                : `${count} results`}
          </Alert>
          {matches.map((row) => (
            <Button key={row.id} onPress={() => onSelect(row.id)}>
              {row.label}
            </Button>
          ))}
        </View>
      </View>
    </Page>
  )
}
