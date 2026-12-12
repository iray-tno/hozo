import { BarChart, DonutChart, LineChart, PieChart } from '@hozo/charts'
import { Text, View } from '@hozo/core'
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

function chartFrame(
  title: string,
  hidden: boolean | undefined,
  rows: Record<string, unknown>[] | 'invalid' | 'zero' | undefined,
  draw: (data: Record<string, unknown>[]) => ReactNode,
) {
  return (
    <View aria-hidden={hidden}>
      <Text>{title}</Text>
      {rows === undefined ? (
        <Text>Waiting for data</Text>
      ) : rows === 'invalid' ? (
        <Text>Invalid chart data</Text>
      ) : rows === 'zero' ? (
        <Text>No positive values</Text>
      ) : rows.length === 0 ? (
        <Text>No data</Text>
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
    return chartFrame(title, accessibility.hidden, checked, (data) => (
      <Chart accessibilityLabel={title} data={data} x={x} series={series} height={240} />
    ))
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
        return chartFrame(title, accessibility.hidden, rows, (data) => (
          <Chart accessibilityLabel={title} data={data} x={category} value={value} height={240} />
        ))
      },
    }),
  ],
})
