import { barChartEntry, lineChartEntry, pieChartEntry } from './chart-data.ts'
import { hozoUiSchemaCatalog } from './hozo-catalog-schemas.ts'
import { extendA2uiSchemaCatalog } from './protocol.ts'

export { BarChartSchema, LineChartSchema, PieChartSchema } from './chart-data.ts'

export const HOZO_A2UI_CHARTS_CATALOG_ID = 'urn:hozo:a2ui:ui+charts:v1'

export const hozoChartsSchemaCatalog = extendA2uiSchemaCatalog(hozoUiSchemaCatalog, {
  id: HOZO_A2UI_CHARTS_CATALOG_ID,
  description: 'Semantic @hozo/ui components and accessible charts.',
  components: [barChartEntry, lineChartEntry, pieChartEntry],
})
