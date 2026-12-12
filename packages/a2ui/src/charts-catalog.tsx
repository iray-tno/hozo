import { BarChart } from '@hozo/charts'
import { Text, View } from '@hozo/core'
import type { z } from 'zod'
import { type BarChartSchema, barChartEntry, matchesBarRows } from './bar-chart.ts'
import { hozoChartsSchemaCatalog } from './charts-schemas.ts'
import { defineA2uiComponent, extendA2uiCatalog } from './engine.ts'
import { hozoUiCatalog } from './hozo-catalog.tsx'

export { HOZO_A2UI_CHARTS_CATALOG_ID } from './charts-schemas.ts'

export const hozoChartsCatalog = extendA2uiCatalog(hozoUiCatalog, {
  id: hozoChartsSchemaCatalog.id,
  description: hozoChartsSchemaCatalog.description,
  components: [
    defineA2uiComponent({
      ...barChartEntry,
      presenter: ({ props, accessibility }) => {
        // Only rows can be a binding. Check just the columns this chart
        // reads: another chart may use different columns at the same path.
        const { title, x, series } = props as Omit<z.infer<typeof BarChartSchema>, 'rows'>
        const rows = props.rows
        return (
          <View aria-hidden={accessibility.hidden}>
            <Text>{title}</Text>
            {rows === undefined ? (
              <Text>Waiting for data</Text>
            ) : !matchesBarRows(rows, x, series) ? (
              <Text>Invalid chart data</Text>
            ) : rows.length === 0 ? (
              <Text>No data</Text>
            ) : (
              <BarChart accessibilityLabel={title} data={rows} x={x} series={series} height={240} />
            )}
          </View>
        )
      },
    }),
  ],
})
