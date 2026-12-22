import { Button, Heading, ScrollView, Separator, Text, TextInput, View } from '@hozo/core'
import { ForeignSyncBadge } from './foreign-badge.tsx'
import { type NotesStore, useStoreSelector } from './store.ts'

export interface FieldNotesExpoScreenProps {
  store: NotesStore
  subtitle: string
  onSave?: () => void
}

export function FieldNotesExpoScreen({ store, subtitle, onSave }: FieldNotesExpoScreenProps) {
  const draftTitle = useStoreSelector(store, (s) => s.draftTitle)
  const savedCount = useStoreSelector(store, (s) => s.savedCount)
  const busy = useStoreSelector(store, (s) => s.busy)
  const lastSyncedLabel = useStoreSelector(store, (s) => s.lastSyncedLabel)

  const handleSave = () => {
    store.dispatch({ type: 'SAVE_COMMIT' })
    onSave?.()
  }

  return (
    <ScrollView className="flex-1 bg-slate-50 dark:bg-slate-950">
      <View className="p-4 gap-4 w-full">
        <View className="bg-blue-600 dark:bg-blue-700 rounded-2xl shadow-md p-4 gap-2">
          <Heading level={2} className="text-white text-xl font-bold">
            {draftTitle}
          </Heading>
          <Text className="text-slate-100 text-sm leading-5 line-clamp-2">{subtitle}</Text>
        </View>

        <View className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 gap-3 shadow-sm">
          <TextInput
            defaultValue={draftTitle}
            placeholder="Note title"
            onChangeText={(next: string) =>
              store.dispatch({ type: 'SET_DRAFT_TITLE', title: next })
            }
            accessibilityLabel="Note title"
            className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />

          <Separator className="w-full" />

          <View className="flex-row items-center gap-2">
            <View className="bg-emerald-500 rounded-full w-3 h-3" />
            <Text className="text-slate-600 dark:text-slate-300 text-xs font-medium tracking-wide">
              {lastSyncedLabel}
            </Text>
          </View>

          <ForeignSyncBadge status={lastSyncedLabel} savedCount={savedCount} />

          <Button
            onPress={handleSave}
            disabled={busy}
            accessibilityLabel="Save note"
            className="w-full py-3 px-4 rounded-xl bg-blue-600 dark:bg-blue-500 disabled:opacity-50"
          >
            <Text className="text-white font-semibold text-center">Save note</Text>
          </Button>
        </View>
      </View>
    </ScrollView>
  )
}
