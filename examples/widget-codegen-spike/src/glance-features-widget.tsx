import { Image, Link, Progress, Section, Separator, Text, View } from '@hozo/core'

export interface MetricRow {
  id: string
  label: string
  value: string
}

export interface GlanceFeaturesProps {
  headline: string
  summary?: string
  ratio: number
  isUrgent: boolean
  detailUrl: string
  rows: MetricRow[]
}

/**
 * Broad Jetpack Glance 1.1 surface coverage fixture compiled against real
 * `androidx.glance:glance-appwidget:1.1.1` + Kotlin Compose Compiler in CI:
 * exercises local drawables (`R.drawable.ic_hozo_status`), `ContentScale`,
 * `Visibility`, typography flags (`FontStyle`, `TextAlign`, `TextDecoration`,
 * `maxLines`), asymmetric padding, `size`/`defaultWeight`, loops, optionals,
 * determinate + indeterminate progress, separators, and dynamic deep links.
 */
export function GlanceFeaturesWidget({
  headline,
  summary,
  ratio,
  isUrgent,
  detailUrl,
  rows,
}: GlanceFeaturesProps) {
  return (
    <Section
      className="flex-col gap-2 pt-3 pr-4 pb-2 pl-4 rounded-xl bg-white dark:bg-slate-900"
      accessibilityLabel={headline}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Image
            src="drawable:ic_hozo_status"
            className="w-6 h-6 object-contain"
            accessibilityLabel="Status icon"
          />
          <Text className="text-sm font-bold text-slate-900 dark:text-slate-50 line-clamp-2">
            {headline}
          </Text>
        </View>
        <Text
          className={
            isUrgent
              ? 'text-xs font-medium italic text-center text-red-600'
              : 'text-xs font-medium italic text-center text-emerald-600'
          }
        >
          {isUrgent ? 'Urgent' : 'Normal'}
        </Text>
      </View>

      {summary && (
        <Text className="text-xs text-slate-600 dark:text-slate-300 underline">{summary}</Text>
      )}

      <Progress value={ratio} max={100} className="w-full" />
      <Progress className="w-full" />

      <Separator />

      <View className="flex-col gap-1">
        {rows.map((row) => (
          <View key={row.id} className="flex-row items-center justify-between">
            <Text className="flex-1 text-xs font-medium text-slate-700 dark:text-slate-200">
              {row.label}
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400">{row.value}</Text>
          </View>
        ))}
      </View>

      <Text className="hidden text-xs">Hidden note</Text>
      <Text className="invisible text-xs">Invisible spacer</Text>

      <Link href={detailUrl} className="text-xs font-bold text-blue-600">
        Inspect metrics
      </Link>
    </Section>
  )
}
