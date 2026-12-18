import { Button, ScrollView, Text, View } from '@hozo/core'
import { Dialog, SortableHandle, SortableList, WindowedTable } from '@hozo/patterns'
import { HozoButton } from '@hozo/ui'
import { useState } from 'react'

// The components most likely to break when Expo, not Hozo's own plugin,
// bundles the Web: a dialog's top layer, a pointer-driven reorder, a windowed
// table that measures its scroller, and a styled component shipped as source.
// `scripts/check-web.mjs` drives each of them in the exported site.

const START = ['Alpha', 'Bravo', 'Charlie', 'Delta']
const ROWS = Array.from({ length: 1000 }, (_, index) => ({
  id: String(index),
  name: `Row ${index}`,
}))

export default function Components() {
  const [items, setItems] = useState(START)
  const [open, setOpen] = useState(false)
  const [closes, setCloses] = useState(0)
  return (
    <ScrollView className="flex-1 bg-white">
      <View className="gap-4 p-6">
        <View testID="actions" className="flex-row gap-3">
          <Button
            className="rounded bg-blue-600 p-3"
            onPress={() => setItems((now) => [...now].reverse())}
          >
            <Text className="text-white">Reverse</Text>
          </Button>
          <Button className="rounded bg-blue-600 p-3" onPress={() => setOpen(true)}>
            <Text className="text-white">Open dialog</Text>
          </Button>
        </View>
        <Text testID="order" className="text-slate-900">{`order ${items.join(' ')}`}</Text>
        <Text testID="closes" className="text-slate-900">{`closes ${closes}`}</Text>
        <SortableList
          accessibilityLabel="Order"
          ordered
          items={items}
          keyExtractor={(item) => item}
          itemLabel={(item) => item}
          onReorder={({ from, to }) =>
            setItems((now) => {
              const next = [...now]
              next.splice(to, 0, ...next.splice(from, 1))
              return next
            })
          }
          renderItem={({ item }) => (
            <View className="h-14 flex-row items-center gap-3 border-b border-white bg-amber-200 px-3">
              <SortableHandle accessibilityLabel={`Move ${item}`}>
                <View className="h-10 w-10 items-center justify-center bg-slate-300">
                  <Text className="text-slate-900">=</Text>
                </View>
              </SortableHandle>
              <Text className="text-slate-900">{item}</Text>
            </View>
          )}
        />
        <WindowedTable
          accessibilityLabel="Rows"
          data={ROWS}
          getRowKey={(row) => row.id}
          rowHeight={40}
          maxHeight={300}
          columns={[
            { key: 'id', header: 'Id', width: 80, getText: (row) => row.id },
            { key: 'name', header: 'Name', width: 200, getText: (row) => row.name },
          ]}
        />
        <HozoButton tone="accent" disabled onPress={() => {}}>
          Disabled
        </HozoButton>
      </View>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false)
          setCloses((n) => n + 1)
        }}
        closeOnBackdropPress
        accessibilityLabel="Rename"
        className="h-full w-full items-center justify-center bg-transparent p-6"
        scrimClassName="bg-slate-900/50"
      >
        <View className="w-full max-w-sm gap-3 rounded-lg bg-white p-6">
          <Text className="text-slate-900">Panel text</Text>
          <Button className="rounded bg-blue-600 p-3" onPress={() => setOpen(false)}>
            <Text className="text-white">Done</Text>
          </Button>
        </View>
      </Dialog>
    </ScrollView>
  )
}
