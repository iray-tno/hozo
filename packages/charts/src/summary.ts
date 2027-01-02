// What a chart says before any one value: how many categories, the range
// they cover, and each series' lowest and highest point. A reader gets the
// shape at once instead of building it from rows, and at a size where a row
// per category is too many to list, it is what a reader has in place of the
// table (docs/measurements/charts-scale.md).

import { datumTitle } from './active.ts'
import type { Candles } from './candlestick.ts'
import type { ChartModel, ChartSeries } from './model.ts'
import { namesOf } from './names.ts'
import type { Sankey } from './sankey.ts'
import { KEPT_LABEL } from './shape.ts'
import type { Tree } from './treemap.ts'

/**
 * Above this many categories the table is left out unless `showTable` asks
 * for it. At 1,000 rows the table costs about 45 ms to draw, at 20,000 about
 * 350 ms, and nobody reads twenty thousand rows one at a time.
 */
export const TABLE_ROW_LIMIT = 1000

/** Whether the table is drawn: always when shown, else only up to the limit. */
export function includesTable(count: number, showTable: boolean): boolean {
  return showTable || count <= TABLE_ROW_LIMIT
}

/**
 * "Kept from the stage before: Signup 40%, Trial 50%. Trial is 20% of
 * Visit." Each stage that has a share, then the last stage against the
 * first, which is the funnel's overall rate.
 */
function funnelSentence(model: ChartModel, read: (value: number) => string): string {
  const categories = namesOf(model)
  const kept = model.values[1] ?? []
  const counts = model.values[0] ?? []
  const shares = kept.flatMap((share, i) =>
    share === undefined ? [] : [`${categories.at(i)} ${read(share)}`],
  )
  const parts = [
    shares.length > 0 ? `${KEPT_LABEL}: ${shares.join(', ')}.` : `${KEPT_LABEL}: none.`,
  ]
  const first = counts[0]
  const last = counts[counts.length - 1]
  if (counts.length > 2 && first !== undefined && first > 0 && last !== undefined)
    parts.push(
      `${categories.at(counts.length - 1)} is ${read(last / first)} of ${categories.at(0)}.`,
    )
  return parts.join(' ')
}

/**
 * "3 groups, 9 items in all, totalling 1,000. Hardware 450 (45%), largest
 * Phones 200. …" A treemap is read by its top level and what is biggest
 * in each, which is what its areas show; extremes across levels would set
 * a group against its own parts.
 */
function treeSummary(
  model: ChartModel,
  tree: Tree,
  read: (value: number) => string,
  share: (value: number) => string,
): string {
  const categories = namesOf(model)
  const values = model.values[0] ?? []
  const shares = model.values[1] ?? []
  const leaves = tree.children.filter((below) => below.length === 0).length
  const total = tree.top.reduce((sum, i) => sum + Math.max(0, values[i] ?? 0), 0)
  const groups = tree.top.length
  const parts = [
    `${groups.toLocaleString('en-US')} ${groups === 1 ? 'group' : 'groups'}, ` +
      `${leaves.toLocaleString('en-US')} ${leaves === 1 ? 'item' : 'items'} in all, totalling ${read(total)}.`,
  ]
  const named = tree.top.map((i) => {
    const value = values[i]
    if (value === undefined) return `${categories.at(i)} no value`
    const part = shares[i] === undefined ? '' : ` (${share(shares[i] as number)})`
    let largest = -1
    for (const child of tree.children[i] ?? [])
      if (
        (values[child] ?? Number.NEGATIVE_INFINITY) > (values[largest] ?? Number.NEGATIVE_INFINITY)
      )
        largest = child
    const most =
      largest >= 0 ? `, largest ${categories.at(largest)} ${read(values[largest] as number)}` : ''
    return `${categories.at(i)} ${read(value)}${part}${most}`
  })
  parts.push(`${named.join('; ')}.`)
  const gaps = values.filter((value) => value === undefined).length
  if (gaps > 0) parts.push(`${gaps.toLocaleString('en-US')} without a value.`)
  return parts.join(' ')
}

/**
 * "6 flows between 5 nodes. In: Visit 1,000. Out: Paid 120, Left 880.
 * Largest flow: Visit to Left 500." A Sankey is read by what enters it,
 * where it all ends up and its widest flow, which is what its bands show.
 */
function sankeySummary(model: ChartModel, sankey: Sankey, read: (value: number) => string): string {
  const values = model.values[0] ?? []
  const count = values.length
  const { nodes } = sankey
  const parts = [
    `${count.toLocaleString('en-US')} ${count === 1 ? 'flow' : 'flows'} between ` +
      `${nodes.length.toLocaleString('en-US')} ${nodes.length === 1 ? 'node' : 'nodes'}.`,
  ]
  const starts = nodes.filter((node) => node.in === 0 && node.out > 0)
  const ends = nodes.filter((node) => node.out === 0 && node.in > 0)
  if (starts.length) parts.push(`In: ${starts.map((n) => `${n.name} ${read(n.out)}`).join(', ')}.`)
  if (ends.length) parts.push(`Out: ${ends.map((n) => `${n.name} ${read(n.in)}`).join(', ')}.`)
  let largest = -1
  for (let i = 0; i < count; i++)
    if ((values[i] ?? Number.NEGATIVE_INFINITY) > (values[largest] ?? Number.NEGATIVE_INFINITY))
      largest = i
  if (largest >= 0)
    parts.push(`Largest flow: ${datumTitle(model, largest)} ${read(values[largest] as number)}.`)
  const gaps = values.filter((value) => value === undefined).length
  if (gaps > 0) parts.push(`${gaps.toLocaleString('en-US')} without a value.`)
  const back = sankey.back.length
  if (back > 0)
    parts.push(
      `${back.toLocaleString('en-US')} ${back === 1 ? 'flow runs' : 'flows run'} back to an earlier node, listed but not drawn.`,
    )
  return parts.join(' ')
}

/**
 * "Opened at $182, closed at $190. Highest $205 at Sep 9, lowest $170 at
 * Sep 18. 11 closed higher, 8 lower, 1 unchanged." The period as a whole
 * and which way its candles went; each price's own extremes would say the
 * same thing four times.
 */
function candleSummary(
  model: ChartModel,
  candles: Candles,
  read: (value: number) => string,
): string {
  const [opens = [], highs = [], lows = [], closes = []] = model.values
  const { drawn, invalid } = candles
  const parts: string[] = []
  const first = drawn[0]
  const last = drawn.at(-1)
  if (first === undefined || last === undefined) parts.push('No candles.')
  else {
    let [top, bottom] = [first, first]
    let [higher, lower] = [0, 0]
    for (const i of drawn) {
      if ((highs[i] as number) > (highs[top] as number)) top = i
      if ((lows[i] as number) < (lows[bottom] as number)) bottom = i
      const change = (closes[i] as number) - (opens[i] as number)
      if (change > 0) higher++
      else if (change < 0) lower++
    }
    const same = drawn.length - higher - lower
    const count = (n: number) => n.toLocaleString('en-US')
    parts.push(
      `Opened at ${read(opens[first] as number)}, closed at ${read(closes[last] as number)}.`,
      `Highest ${read(highs[top] as number)} at ${model.categories[top]}, ` +
        `lowest ${read(lows[bottom] as number)} at ${model.categories[bottom]}.`,
      `${count(higher)} closed higher, ${count(lower)} lower${same ? `, ${count(same)} unchanged` : ''}.`,
    )
  }
  const missing = model.categories.length - drawn.length - invalid.length
  if (missing > 0) parts.push(`${missing.toLocaleString('en-US')} without all four prices.`)
  if (invalid.length > 0)
    parts.push(
      `${invalid.length.toLocaleString('en-US')} not drawn, as the high and low do not contain the open and close.`,
    )
  return parts.join(' ')
}

/**
 * "3 categories, Jan to Mar. Online: lowest $90 at Mar, highest $200 at
 * Feb. In store: lowest $60 at Mar, highest $80 at Jan, 1 without a value."
 */
export function chartSummary(
  model: ChartModel,
  series: readonly ChartSeries[],
  format: (value: number) => string = String,
  tableOmitted = false,
): string {
  const categories = namesOf(model)
  const count = categories.length
  if (count === 0) return 'No data.'
  if (model.tree || model.sankey) {
    const text = model.tree
      ? treeSummary(model, model.tree, series[0]?.format ?? format, series[1]?.format ?? format)
      : sankeySummary(model, model.sankey as Sankey, series[0]?.format ?? format)
    return tableOmitted
      ? `${text} Too many to list as a table; step through them on the chart.`
      : text
  }
  const x = model.xColumn
  const parts: string[] = []
  if (model.grid) {
    const { rows, columns } = model.grid
    const span = (names: string[]) =>
      names.length === 1 ? names[0] : `${names[0]} to ${names[names.length - 1]}`
    parts.push(
      `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'row' : 'rows'} by ` +
        `${columns.length.toLocaleString('en-US')} ${columns.length === 1 ? 'column' : 'columns'}, ` +
        `${span(rows)} and ${span(columns)}.`,
    )
  } else if (x) {
    // Rows are in x order, so the first and last give the x range.
    const first = x.values[0] ?? ''
    const last = x.values[count - 1] ?? ''
    const range = count === 1 ? `${x.label} ${first}` : `${x.label} from ${first} to ${last}`
    parts.push(`${count.toLocaleString('en-US')} ${count === 1 ? 'point' : 'points'}, ${range}.`)
  } else {
    const noun = count === 1 ? 'category' : 'categories'
    const range =
      count === 1 ? `${categories.at(0)}` : `${categories.at(0)} to ${categories.at(count - 1)}`
    parts.push(`${count.toLocaleString('en-US')} ${noun}, ${range}.`)
  }
  // Each value is read as given; the scale only says why the drawing looks as it does.
  if (model.log) parts.push('Values on a log scale.')
  if (model.candles) parts.push(candleSummary(model, model.candles, format))
  else
    series.forEach((entry, index) => {
      const values = model.values[index] ?? []
      const read = entry.format ?? format
      // A funnel's second series is read stage by stage: what each kept of the
      // one before is the point of a funnel, and its extremes alone are not.
      if (model.funnel && index === 1) {
        parts.push(funnelSentence(model, read))
        return
      }
      let low = -1
      let high = -1
      let gaps = 0
      for (let i = 0; i < count; i++) {
        const value = values[i]
        if (value === undefined) {
          gaps++
          continue
        }
        if (low < 0 || value < (values[low] as number)) low = i
        if (high < 0 || value > (values[high] as number)) high = i
      }
      const missing = gaps > 0 ? `, ${gaps.toLocaleString('en-US')} without a value` : ''
      parts.push(
        low < 0
          ? `${entry.label}: no values.`
          : `${entry.label}: lowest ${read(values[low] as number)} at ${categories.at(low)}, ` +
              `highest ${read(values[high] as number)} at ${categories.at(high)}${missing}.`,
      )
    })
  // Which series the right axis is for: each value is read in its own
  // format already, so this only says why the drawing has two scales.
  if (model.rightAxis?.series.length)
    parts.push(
      `On the right axis: ${model.rightAxis.series.map((i) => series[i]?.label ?? '').join(', ')}.`,
    )
  // A reference is what the values are read against, so it comes after them.
  for (const reference of model.references)
    parts.push(
      reference.to === undefined
        ? `${reference.label}: ${format(reference.value)}.`
        : `${reference.label}: ${format(reference.value)} to ${format(reference.to)}.`,
    )
  if (x && x.missing > 0)
    parts.push(
      `${x.missing.toLocaleString('en-US')} ${x.missing === 1 ? 'row' : 'rows'} without ${x.label} left out.`,
    )
  if (tableOmitted) parts.push('Too many to list as a table; step through them on the chart.')
  return parts.join(' ')
}
