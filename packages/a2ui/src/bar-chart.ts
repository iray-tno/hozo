import { z } from '#zod'
import { DataBindingSchema } from './protocol.ts'

// Bound the drawing and the accessible table together, including after
// updateDataModel, which does not pass through the component schema.
const MAX_ROWS = 50
const name = z.string().regex(/\S/)
const field = z.object({ key: name, label: name }).strict()
// The A2UI resolver interprets objects containing @call as function calls.
// Inline rows are literal data, not another place to invoke functions.
const row = z.record(
  z.string().regex(/^(?!@call$)/),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
)

export function matchesBarRows(
  rows: unknown,
  x: { key: string },
  series: readonly { key: string }[],
): rows is Record<string, unknown>[] {
  return (
    Array.isArray(rows) &&
    rows.length <= MAX_ROWS &&
    rows.every((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false
      const category = item[x.key]
      return (
        Object.hasOwn(item, x.key) &&
        typeof category === 'string' &&
        /\S/.test(category) &&
        series.every(
          ({ key }) =>
            Object.hasOwn(item, key) && (item[key] === null || Number.isFinite(item[key])),
        )
      )
    })
  )
}

export const BarChartSchema = z
  .object({
    title: name,
    rows: z.union([DataBindingSchema, z.array(row).max(MAX_ROWS)]),
    x: field,
    series: z.array(field).min(1).max(4),
  })
  .strict()
  .refine(
    ({ x, series }) => new Set([x.key, ...series.map((s) => s.key)]).size === series.length + 1,
    { path: ['series'], message: 'Use distinct category and series keys.' },
  )
  .refine(({ rows, x, series }) => !Array.isArray(rows) || matchesBarRows(rows, x, series), {
    path: ['rows'],
    message: 'Each row needs a nonblank category and a number or null for every series.',
  })

export const barChartEntry = {
  name: 'BarChart',
  description:
    'Compare categories. Use distinct keys: x names a text field and each series a numeric field (null for a gap). Bind rows to an array or supply it inline.',
  schema: BarChartSchema,
}
