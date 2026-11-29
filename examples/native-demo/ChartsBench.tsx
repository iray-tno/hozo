// RFC 015's Native evidence: the same Bar and Line charts the Web tests
// render, through @hozo/charts' Native entry (react-native-svg and an
// `onLayout` box). It lives in the optional-renderer entry beside Canvas,
// so the main demo's bundle budget keeps measuring what Hozo costs an app
// that does not install charts.
//
// Drawn with the theme's `texture` and the line's `endLabels`, so the
// emulator's screenshot (`canvas-android.png`) shows react-native-svg
// drawing a `Pattern` fill and a dashed line, which a type check cannot.
// Both are drawing only: the tree TalkBack walks is the same.
//
// The heatmap is two rows of three, so its table adds a handful of stops
// to the TalkBack walk that ends here rather than a lap's worth.

import {
  BarChart,
  ChartThemeProvider,
  DonutChart,
  HeatmapChart,
  LineChart,
  Sparkline,
} from '@hozo/charts'
import { Text, View } from '@hozo/core'

const sales = [
  { month: 'Jan', online: 120, store: 80 },
  { month: 'Feb', online: 200, store: null },
  { month: 'Mar', online: 90, store: 60 },
  { month: 'Apr', online: 160, store: 110 },
]
const series = [
  { key: 'online', label: 'Online' },
  { key: 'store', label: 'In store' },
]

const shifts = [
  { day: 'Sat', am: 4, mid: 12, pm: 9 },
  { day: 'Sun', am: 2, mid: 7, pm: null },
]
const shiftColumns = [
  { key: 'am', label: 'Morning' },
  { key: 'mid', label: 'Midday' },
  { key: 'pm', label: 'Evening' },
]

export function ChartsBench() {
  return (
    <ChartThemeProvider theme={{ texture: true }}>
      <View className="gap-4 p-4" testID="charts-bench">
        <Text className="text-lg font-semibold">Charts</Text>
        <BarChart
          accessibilityLabel="Native chart: revenue by month"
          data={sales}
          x={{ key: 'month' }}
          series={series}
          height={200}
          textColor="#4b5563"
        />
        <LineChart
          accessibilityLabel="Native chart: revenue trend"
          data={sales}
          x={{ key: 'month' }}
          series={series}
          height={200}
          textColor="#4b5563"
          points
          endLabels
        />
        <DonutChart
          accessibilityLabel="Native chart: revenue by channel"
          data={sales}
          x={{ key: 'month' }}
          value={{ key: 'online', label: 'Online' }}
          height={200}
          textColor="#4b5563"
        />
        <HeatmapChart
          accessibilityLabel="Native chart: visits by shift"
          data={shifts}
          x={{ key: 'day', label: 'Day' }}
          columns={shiftColumns}
          value={{ label: 'Visits' }}
          height={140}
          textColor="#4b5563"
        />
        <Sparkline
          accessibilityLabel="Native sparkline: online revenue"
          values={[120, 200, 90, 160]}
        />
      </View>
    </ChartThemeProvider>
  )
}
