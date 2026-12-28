// Two sortable lists, so TalkBack can be asked what reordering one is like.
//
// A screen-reader user does not drag: each handle offers its moves as actions
// (RFC 023). `scripts/android-sortable-talkback.mjs` performs those actions on
// the handle TalkBack is on, and reads what was said and where the focus is
// afterwards (#2729). `sortable.js` is the entry that draws it.
//
// The order is logged, not announced: an announcement would itself be among
// what TalkBack says.

import { Heading, Text, View } from '@hozo/core'
import { Slider, SortableHandle, SortableList, SortableScope } from '@hozo/patterns'
import { useEffect, useState } from 'react'
import { Linking, View as NativeView, Platform } from 'react-native'

const START: Record<string, string[]> = {
  Tasks: ['Alpha', 'Bravo', 'Charlie', 'Pinned'],
  Done: ['Echo'],
}

export default function SortableScreen() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (Platform.OS === 'android') {
      void Linking.getInitialURL().then((initial) => setUrl(initial ?? null))
    }
  }, [])
  if (url === 'hozonativedemo://census/slider') return <SliderProbe />
  return url === 'hozonativedemo://census/window' ? <WindowProbe /> : <Board />
}

const observeKey: NonNullable<
  import('react').ComponentProps<typeof NativeView>['onKeyDownCapture']
> = ({ nativeEvent }) => {
  if (nativeEvent.key === 'ArrowDown' || nativeEvent.code === 'ArrowDown') {
    console.info(`[hozo-key] down alt=${nativeEvent.altKey}`)
  }
}

function SliderProbe() {
  const [value, setValue] = useState(50)
  useEffect(() => {
    console.info(`[hozo-sortable] ${JSON.stringify({ value })}`)
  }, [value])
  return (
    <NativeView
      style={{ flex: 1, justifyContent: 'center', padding: 24 }}
      onKeyDownCapture={observeKey}
    >
      <Text>Volume: {value}</Text>
      <Slider
        accessibilityLabel="Volume"
        value={value}
        onValueChange={setValue}
        style={{ height: 48 }}
        thumbStyle={{ width: 36, height: 36, backgroundColor: 'blue' }}
      />
    </NativeView>
  )
}

function WindowProbe() {
  const [items, setItems] = useState(() => Array.from({ length: 1000 }, (_, i) => String(i)))
  // Log committed positions, not the requested move. The entire list exceeds a logcat line.
  useEffect(() => {
    const order = {
      count: items.length,
      zero: items.indexOf('0'),
      first: items[0],
      last: items.at(-1),
    }
    console.info(`[hozo-sortable] ${JSON.stringify(order)}`)
  }, [items])
  return (
    <NativeView
      style={{ flex: 1, justifyContent: 'center', backgroundColor: 'white' }}
      onKeyDownCapture={observeKey}
    >
      <SortableList
        accessibilityLabel="Queue"
        style={{ height: 240, flexGrow: 0 }}
        rowHeight={48}
        overscan={1}
        items={items}
        keyExtractor={(item) => item}
        itemLabel={(item) => `Row ${item}`}
        onReorder={({ from, to }) => {
          const next = [...items]
          next.splice(from, 1)
          next.splice(to, 0, items[from] as string)
          setItems(next)
        }}
        renderItem={({ item }) => (
          <SortableHandle accessibilityLabel={`Move Row ${item}`}>
            <View className="h-12 justify-center">
              <Text className="text-slate-900">Row {item}</Text>
            </View>
          </SortableHandle>
        )}
      />
    </NativeView>
  )
}

function Board() {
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
