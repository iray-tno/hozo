// Two sortable lists, so TalkBack can be asked what reordering one is like.
//
// A screen-reader user does not drag: each handle offers its moves as actions
// (RFC 023). `scripts/android-sortable-talkback.mjs` opens this by
// `hozonativedemo://sortable`, performs those actions on the handle TalkBack
// is on, and reads what was said and where the focus is afterwards (#2729).
//
// The order is logged, not announced: an announcement would itself be among
// what TalkBack says.

import { Heading, Text, View } from '@hozo/core'
import { SortableHandle, SortableList, SortableScope } from '@hozo/patterns'
import { useEffect, useState } from 'react'

const START: Record<string, string[]> = {
  Tasks: ['Alpha', 'Bravo', 'Charlie', 'Pinned'],
  Done: ['Echo'],
}

export default function SortableScreen() {
  const [lists, setLists] = useState(START)
  useEffect(() => {
    console.info(`[hozo-sortable] ${JSON.stringify(lists)}`)
  }, [lists])
  const move = (
    item: string,
    from: { list: string; index: number },
    to: { list: string; index: number },
  ) =>
    setLists((current) => {
      const next = { ...current }
      next[from.list] = (next[from.list] ?? []).filter((_, index) => index !== from.index)
      const into = [...(next[to.list] ?? [])]
      into.splice(to.index, 0, item)
      next[to.list] = into
      return next
    })
  return (
    <View className="flex-1 gap-4 bg-white p-6 pt-[env(safe-area-inset-top)]">
      <Heading level={1} className="text-2xl font-bold text-slate-900">
        Reorder
      </Heading>
      <SortableScope onMove={({ key, from, to }) => move(key, from, to)}>
        {Object.entries(lists).map(([id, items]) => (
          <View key={id} className="gap-2">
            <Text className="text-lg text-slate-900">{id}</Text>
            <SortableList
              id={id}
              accessibilityLabel={id}
              items={items}
              keyExtractor={(item) => item}
              itemLabel={(item) => item}
              isDisabled={(item) => item === 'Pinned'}
              onReorder={({ from, to }) =>
                move(items[from] as string, { list: id, index: from }, { list: id, index: to })
              }
              renderItem={({ item }) => (
                <View className="flex-row items-center gap-3 py-1">
                  <SortableHandle accessibilityLabel={`Move ${item}`}>
                    <View className="h-12 w-12 items-center justify-center bg-slate-200">
                      <Text className="text-slate-900">=</Text>
                    </View>
                  </SortableHandle>
                  <Text className="text-slate-900">{item}</Text>
                </View>
              )}
            />
          </View>
        ))}
      </SortableScope>
    </View>
  )
}
