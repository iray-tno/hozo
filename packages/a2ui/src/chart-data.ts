import { z } from '#zod'
import { ActionSchema, bindingPath, DataBindingSchema, parseJsonPointer } from './protocol.ts'

// Bound the drawing and the accessible table together, including after
// updateDataModel, which does not pass through the component schema.
const MAX_ROWS = 50
// A narrow box puts one legend row below the pie for each slice. Keep
// room for the circle and stay within the default six-colour palette.
const MAX_PIE_ROWS = 6
const name = z.string().regex(/\S/)
const field = z.object({ key: name, label: name }).strict()
// The A2UI resolver interprets objects containing @call as function calls.
// Inline rows are literal data, not another place to invoke functions.
const row = z.record(
  z.string().regex(/^(?!@call$)/),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
)

export function matchesChartRows(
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

const weight = z.number().optional().meta({
  description: 'Share of the free space, for a direct child of a Row or Column.',
})

export const LineChartSchema = z
  .object({
    title: name,
    rows: z.union([DataBindingSchema, z.array(row).max(MAX_ROWS)]),
    x: field,
    series: z.array(field).min(1).max(4),
    weight,
  })
  .strict()
  .refine(
    ({ x, series }) => new Set([x.key, ...series.map((s) => s.key)]).size === series.length + 1,
    { path: ['series'], message: 'Use distinct category and series keys.' },
  )
  .refine(({ rows, x, series }) => !Array.isArray(rows) || matchesChartRows(rows, x, series), {
    path: ['rows'],
    message: 'Each row needs a nonblank category and a number or null for every series.',
  })

export function uniqueRowKeys(rows: Record<string, unknown>[], key: string) {
  const seen = new Set<string>()
  for (const item of rows) {
    const id = item[key]
    if (!Object.hasOwn(item, key) || typeof id !== 'string' || !id.trim() || seen.has(id))
      return false
    seen.add(id)
  }
  return true
}

export const BarChartSchema = LineChartSchema.safeExtend({
  selection: DataBindingSchema.optional(),
  rowKey: name.optional(),
  selectionLabel: name.optional(),
  action: ActionSchema.optional(),
}).refine(
  ({ selection, rowKey, selectionLabel, action, rows }) => {
    if (!selection) return !rowKey && !selectionLabel && !action
    if (!rowKey || !selectionLabel) return false
    // Absolute paths make overlap decidable even inside a repeated child.
    const target = bindingPath(selection)
    if (!target.startsWith('/') || target === '/') return false
    if (Array.isArray(rows)) return uniqueRowKeys(rows, rowKey)
    const source = bindingPath(rows)
    if (!source.startsWith('/')) return false
    const a = parseJsonPointer(source)
    const b = parseJsonPointer(target)
    return a.slice(0, Math.min(a.length, b.length)).some((segment, i) => segment !== b[i])
  },
  {
    path: ['selection'],
    message:
      'Supply selection, selectionLabel and unique string rowKey together. Use separate absolute paths for rows and selection. Only selectable charts accept action.',
  },
)

export const barChartEntry = {
  name: 'BarChart',
  description:
    'Compare categories. Use distinct keys: x names a text field and each series a numeric field (null for a gap). Bind rows to an array or supply it inline. For a detail picker provide rowKey (unique string column), selectionLabel and selection (separate absolute path for [row ID, series key]). Optional action runs on user choice only.',
  schema: BarChartSchema,
}

// Lines follow the supplied categories in order, not a continuous time axis.
export const lineChartEntry = {
  name: 'LineChart',
  description:
    'Show a trend in row order. Use distinct keys: x names a text field and each series a numeric field (null for a gap). Bind rows to an array or supply it inline.',
  schema: LineChartSchema,
}

// The renderer draws positive values only. Silently dropping a negative
// or a missing part would make the remaining shares look like a whole.
export function pieRowsState(rows: unknown, category: { key: string }, value: { key: string }) {
  if (!matchesChartRows(rows, category, [value]) || rows.length > MAX_PIE_ROWS) return 'invalid'
  let total = 0
  for (const item of rows) {
    const amount = item[value.key]
    if (typeof amount !== 'number' || amount < 0) return 'invalid'
    total += amount
  }
  if (!Number.isFinite(total)) return 'invalid'
  return rows.length && total === 0 ? 'zero' : rows
}

export const PieChartSchema = z
  .object({
    title: name,
    rows: z.union([DataBindingSchema, z.array(row).max(MAX_PIE_ROWS)]),
    category: field,
    value: field,
    variant: z.enum(['pie', 'donut']).optional(),
    weight,
  })
  .strict()
  .refine(({ category, value }) => category.key !== value.key, {
    path: ['value'],
    message: 'Use distinct category and value keys.',
  })
  .refine(
    ({ rows, category, value }) =>
      !Array.isArray(rows) || pieRowsState(rows, category, value) !== 'invalid',
    {
      path: ['rows'],
      message: 'Use nonblank categories and nonnegative numbers with a finite total.',
    },
  )

export const pieChartEntry = {
  name: 'PieChart',
  description:
    'Show parts of a whole as a pie or donut. Bind or supply up to six rows. Use distinct keys for a text category and a nonnegative numeric value (no gaps).',
  schema: PieChartSchema,
}
