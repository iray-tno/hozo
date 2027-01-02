import { barChartEntry, lineChartEntry, pieChartEntry } from './chart-data.ts'
import { hozoUiSchemaCatalog } from './hozo-catalog-schemas.ts'
import { extendA2uiSchemaCatalog } from './protocol.ts'

export { BarChartSchema, LineChartSchema, PieChartSchema } from './chart-data.ts'

export const HOZO_A2UI_CHARTS_CATALOG_ID = 'urn:hozo:a2ui:ui+charts:v2'

export const hozoChartsSchemaCatalog = extendA2uiSchemaCatalog(hozoUiSchemaCatalog, {
  id: HOZO_A2UI_CHARTS_CATALOG_ID,
  description: 'A2UI Basic Catalog with Hozo UI extensions and accessible charts.',
  components: [barChartEntry, lineChartEntry, pieChartEntry],
})
