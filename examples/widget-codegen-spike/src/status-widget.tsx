import { Link, Progress, Section, Separator, Text, View } from '@hozo/core'

export interface RouteLeg {
  id: string
  code: string
  gate: string
}

export interface FlightStatusProps {
  flight: string
  destination: string
  delayed: boolean
  progress: number
  note?: string
  legs: RouteLeg[]
}

/**
 * Shared purely declarative widget card that lowers cleanly to all four Hozo
 * targets (Web HTML/CSS, React Native, iOS SwiftUI WidgetKit, and Android
 * Jetpack Glance 1.1) with zero diagnostics.
 */
export function FlightStatusWidget({
  flight,
  destination,
  delayed,
  progress,
  note,
  legs,
}: FlightStatusProps) {
  const statusText = delayed ? 'Delayed' : 'On Time'
  return (
    <Section
      className="flex-col gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900"
      accessibilityLabel={`Flight ${flight} to ${destination}`}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-bold text-slate-900 dark:text-slate-50">{flight}</Text>
        <Text
          className={
            delayed ? 'text-xs font-medium text-red-600' : 'text-xs font-medium text-emerald-600'
          }
        >
          {statusText}
        </Text>
      </View>

      <Text className="text-sm text-slate-600 dark:text-slate-300">{`To ${destination}`}</Text>

      <Progress value={progress} max={100} className="w-full" />

      {note && <Text className="text-xs text-amber-600 dark:text-amber-400">{note}</Text>}

      <Separator />

      <View className="flex-col gap-1">
        {legs.map((leg) => (
          <View key={leg.id} className="flex-row justify-between">
            <Text className="text-xs font-medium text-slate-700 dark:text-slate-200">
              {leg.code}
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400">{`Gate ${leg.gate}`}</Text>
          </View>
        ))}
      </View>

      <Link href="hozo://flight/details" className="text-xs font-bold text-blue-600">
        Open boarding pass
      </Link>
    </Section>
  )
}
