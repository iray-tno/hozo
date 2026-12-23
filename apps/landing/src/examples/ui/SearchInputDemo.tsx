import { Text, View } from '@hozo/core'
import { SearchInput } from '@hozo/ui'
import { useState } from 'react'

export function SearchInputDemo() {
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState('')
  return (
    <View className="w-full max-w-md gap-3">
      <SearchInput
        accessibilityLabel="Search projects"
        placeholder="Search projects"
        value={query}
        onValueChange={setQuery}
        onSearch={setSearched}
      />
      <Text accessibilityLiveRegion="polite" className="text-sm text-hozo-text-muted">
        {searched === '' ? 'Nothing searched yet.' : `Searched for "${searched}".`}
      </Text>
    </View>
  )
}
