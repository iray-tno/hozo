import { Heading, Image, Link, Progress, Text, View } from '@hozo/core'

export interface BatteryWidgetProps {
  device: string
  percent: number
  charging: boolean
  detailHref: string
}

/**
 * WidgetKit / Live Activity showcase exercising native SwiftUI capabilities
 * that exceed Android Glance RemoteViews (`LinearGradient`, per-corner
 * `UnevenRoundedRectangle`, drop shadow, stroke border, SF Symbols,
 * `tabular-nums`, `font-semibold`, and VoiceOver `.isHeader` trait).
 */
export function BatteryLiveWidget({ device, percent, charging, detailHref }: BatteryWidgetProps) {
  return (
    <View className="flex-col gap-3 p-4 rounded-t-2xl rounded-b-lg bg-linear-to-r from-indigo-600 to-sky-500 border border-white/25 shadow-md">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Image src="sf:bolt.fill" className="w-4 h-4 object-contain" accessibilityLabel="Power" />
          <Heading level={3} className="text-sm font-semibold text-white">
            {device}
          </Heading>
        </View>
        <Text className="text-sm font-bold text-white tabular-nums">{`${percent}%`}</Text>
      </View>

      <Progress value={percent} max={100} className="w-full" />

      <View className="flex-row items-center justify-between">
        <Text className="text-xs text-white/80">{charging ? 'Charging now' : 'On battery'}</Text>
        <Link href={detailHref} className="text-xs font-semibold text-white underline">
          Battery details
        </Link>
      </View>
    </View>
  )
}
