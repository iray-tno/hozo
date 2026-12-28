import { Button, Heading, Image, ScrollView, Text, TextInput, View } from '@hozo/core'

export interface FieldNotesScreenProps {
  title: string
  subtitle: string
  // A bundled NitroUI asset can also carry a URI for Hozo's Web/Native source.
  heroImage: NonNullable<import('nitro-ui-renderer').ImageProps['image']> & { uri?: string }
  busy: boolean
  onTitleChange: (next: string) => void
  onSave: () => void
}

export function FieldNotesScreen({
  title,
  subtitle,
  heroImage,
  busy,
  onTitleChange,
  onSave,
}: FieldNotesScreenProps) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      className="flex-1 bg-slate-50 dark:bg-slate-950"
    >
      <View className="p-4 pt-[env(safe-area-inset-top)] gap-4 w-full max-w-md mx-auto">
        <View className="bg-linear-to-r from-blue-600 to-emerald-500 rounded-t-2xl shadow-md p-4 gap-2">
          <Heading level={2} className="text-white text-xl font-bold">
            {title}
          </Heading>
          <Text className="text-slate-100 text-sm leading-5 line-clamp-2">{subtitle}</Text>
        </View>

        <View className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 gap-3 shadow-sm">
          <Image
            src={heroImage}
            alt="Field note cover"
            className="w-full aspect-video object-cover rounded-lg"
          />

          <TextInput
            defaultValue={title}
            placeholder="Note title"
            onChangeText={onTitleChange}
            accessibilityLabel="Note title"
            className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />

          <View className="flex-row items-center justify-between gap-2">
            <View className="translate-x-2 rotate-3 scale-105 bg-emerald-500 rounded-full w-3 h-3" />
            <Text className="text-slate-600 dark:text-slate-300 text-xs font-medium truncate">
              Synced locally via NitroUI JSI host
            </Text>
          </View>

          <Button
            onPress={onSave}
            disabled={busy}
            accessibilityLabel="Save note"
            className="w-full py-3 px-4 rounded-xl bg-blue-600 dark:bg-blue-500 disabled:opacity-50 items-center justify-center"
          >
            <Text className="text-white font-semibold text-center">Save note</Text>
          </Button>
        </View>
      </View>
    </ScrollView>
  )
}
