import { BarChart, DonutChart, LineChart, PieChart } from '@hozo/charts'
import { Text, useHozoMessage, View } from '@hozo/core'
import type { ReactNode } from 'react'
import type { z } from 'zod'
import {
  type BarChartSchema,
  barChartEntry,
  lineChartEntry,
  matchesChartRows,
  type PieChartSchema,
  pieChartEntry,
  pieRowsState,
} from './chart-data.ts'
import { hozoChartsSchemaCatalog } from './charts-schemas.ts'
import { type A2uiPresenterProps, defineA2uiComponent, extendA2uiCatalog } from './engine.ts'
import { hozoUiCatalog } from './hozo-catalog.tsx'

export { HOZO_A2UI_CHARTS_CATALOG_ID } from './charts-schemas.ts'

// A component, not a function the presenters call: its colours follow dark
// mode, which on Native compiles to a hook.
function ChartFrame({
  title,
  hidden,
  rows,
  draw,
}: {
  title: string
  hidden: boolean | undefined
  rows: Record<string, unknown>[] | 'invalid' | 'zero' | undefined
  draw: (data: Record<string, unknown>[]) => ReactNode
}) {
  const say = useHozoMessage()
  return (
    // The body tone reaches the chart's axes, as it reaches the text of
    // every other component, and follows dark mode with the theme.
    <View aria-hidden={hidden} className="text-hozo-text-body">
      <Text className="font-semibold text-hozo-text">{title}</Text>
      {rows === undefined ? (
        <Text>{say('hozo.a2ui.waiting')}</Text>
      ) : rows === 'invalid' ? (
        <Text>{say('hozo.a2ui.invalidChart')}</Text>
      ) : rows === 'zero' ? (
        <Text>{say('hozo.a2ui.noPositive')}</Text>
      ) : rows.length === 0 ? (
        <Text>{say('hozo.a2ui.noData')}</Text>
      ) : (
        draw(rows)
      )}
    </View>
  )
}

function cartesian(Chart: typeof BarChart | typeof LineChart) {
  return ({ props, accessibility }: A2uiPresenterProps) => {
    // Only rows can be a binding. Check just the columns this chart
    // reads: another chart may use different columns at the same path.
    const { title, x, series } = props as Omit<z.infer<typeof BarChartSchema>, 'rows'>
    const rows = props.rows
    const checked = rows === undefined || matchesChartRows(rows, x, series) ? rows : 'invalid'
    return (
      <ChartFrame
        title={title}
        hidden={accessibility.hidden}
        rows={checked}
        draw={(data) => (
          <Chart accessibilityLabel={title} data={data} x={x} series={series} height={240} />
        )}
      />
    )
  }
}

export const hozoChartsCatalog = extendA2uiCatalog(hozoUiCatalog, {
  id: hozoChartsSchemaCatalog.id,
  description: hozoChartsSchemaCatalog.description,
  components: [
    defineA2uiComponent({ ...barChartEntry, presenter: cartesian(BarChart) }),
    defineA2uiComponent({ ...lineChartEntry, presenter: cartesian(LineChart) }),
    defineA2uiComponent({
      ...pieChartEntry,
      presenter: ({ props, accessibility }) => {
        const { title, category, value, variant } = props as Omit<
          z.infer<typeof PieChartSchema>,
          'rows'
        >
        const Chart = variant === 'donut' ? DonutChart : PieChart
        const rows =
          props.rows === undefined ? undefined : pieRowsState(props.rows, category, value)
        return (
          <ChartFrame
            title={title}
            hidden={accessibility.hidden}
            rows={rows}
            draw={(data) => (
              <Chart
                accessibilityLabel={title}
                data={data}
                x={category}
                value={value}
                height={240}
              />
            )}
          />
        )
      },
    }),
  ],
})
