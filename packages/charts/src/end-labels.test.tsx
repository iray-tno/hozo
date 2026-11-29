import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { LineChart } from './index.tsx'
import {
  areaChartModel,
  composedChartModel,
  lineChartModel,
  type Mark,
  spreadLabels,
} from './model.ts'

const data = [
  { month: 'Jan', a: 10, b: 40, c: 5 },
  { month: 'Feb', a: 30, b: 35, c: null },
  { month: 'Mar', a: 50, b: 20, c: null },
]
const series = [
  { key: 'a', label: 'Alpha' },
  { key: 'b', label: 'Beta' },
  { key: 'c', label: 'Gamma' },
]
const input = { data, x: { key: 'month' }, series, width: 480, height: 240 }
const lastPoint = (marks: readonly Mark[], series: number) =>
  marks.filter((mark) => mark.kind === 'point' && mark.series === series).at(-1)

test('labels a line apart, each as near its own height as that allows, inside the bounds', () => {
  assert.deepEqual(spreadLabels([10, 12, 50], 14, 0, 100), [10, 24, 50])
  // Pushed up from the bottom rather than out of the chart.
  assert.deepEqual(spreadLabels([95, 98], 14, 0, 100), [86, 100])
  // In the order given, whatever their heights.
  assert.deepEqual(spreadLabels([50, 10], 14, 0, 100), [50, 10])
  assert.deepEqual(spreadLabels([], 14, 0, 100), [])
})

test('off, nothing changes; on, the plot gives up room on the right for the names', () => {
  const plain = lineChartModel(input)
  assert.equal(plain.endLabels, undefined)
  const labelled = lineChartModel({ ...input, endLabels: true })
  const end = labelled.endLabels
  assert.ok(end)
  assert.ok(labelled.plot.width < plain.plot.width)
  assert.equal(labelled.plot.x + labelled.plot.width + end.width, labelled.width)
  for (const label of end.labels) assert.equal(label.x, labelled.plot.x + labelled.plot.width + 6)
})

test('each name sits level with its last value, a gap at the end taking the value before it', () => {
  const model = lineChartModel({ ...input, endLabels: true })
  const labels = model.endLabels?.labels ?? []
  assert.deepEqual(
    labels.map((label) => label.text),
    ['Alpha', 'Beta', 'Gamma'],
  )
  for (const label of labels) {
    const point = lastPoint(model.marks, label.series)
    assert.ok(point?.kind === 'point')
    assert.ok(Math.abs(label.y - point.cy) < 0.01, label.text)
  }
  // Gamma ends in January, the last month it has a value for.
  const gamma = lastPoint(model.marks, 2)
  assert.equal(gamma?.kind === 'point' && gamma.datum, 0)
  // A series with no value at all has no name to place.
  const empty = lineChartModel({
    ...input,
    data: data.map((row) => ({ ...row, c: null })),
    endLabels: true,
  })
  assert.deepEqual(
    empty.endLabels?.labels.map((label) => label.text),
    ['Alpha', 'Beta'],
  )
})

test('two lines ending together get names a line apart, not one over the other', () => {
  const close = data.map((row) => ({ ...row, b: row.a }))
  const model = lineChartModel({ ...input, data: close, endLabels: true })
  const [alpha, beta] = model.endLabels?.labels ?? []
  assert.ok(alpha && beta)
  assert.ok(Math.abs(alpha.y - beta.y) >= 12 * 1.2 - 0.01)
})

test('a stacked area names each band at the middle of its last thickness', () => {
  const model = areaChartModel({
    ...input,
    data: [
      { month: 'Jan', a: 10, b: 10, c: 10 },
      { month: 'Feb', a: 20, b: 30, c: 40 },
    ],
    stacked: true,
    endLabels: true,
  })
  const floor = model.plot.y + model.plot.height
  const tops = [0, 1, 2].map((series) => {
    const point = lastPoint(model.marks, series)
    return point?.kind === 'point' ? point.cy : Number.NaN
  })
  const labels = model.endLabels?.labels ?? []
  assert.equal(labels.length, 3)
  for (const label of labels) {
    const top = tops[label.series] as number
    const bottom = label.series === 0 ? floor : (tops[label.series - 1] as number)
    assert.ok(Math.abs(label.y - (top + bottom) / 2) < 0.01, label.text)
  }
})

test('the rendered chart: a swatch and a name per series, and a reference label beyond them', () => {
  const html = renderToStaticMarkup(
    <LineChart
      accessibilityLabel="Labelled"
      {...input}
      endLabels
      references={[{ value: 25, label: 'Target' }]}
      theme={{ texture: true }}
    />,
  )
  assert.match(html, />Alpha<\/text>/)
  const model = lineChartModel({
    ...input,
    endLabels: true,
    references: [{ value: 25, label: 'Target' }],
  })
  const end = model.endLabels
  assert.ok(end)
  const right = model.plot.x + model.plot.width
  const target = new RegExp(`<text x="${right + end.width + 6}"[^>]*>Target</text>`)
  assert.match(html, target)
  // The swatch beside Beta is dashed as Beta's line is.
  assert.equal(html.match(/stroke-dasharray="8 6"/g)?.length, 3, 'line, key and name')
})

test('composed: only the lines are named, past the right axis, each read against its own axis', () => {
  const composed = {
    data: [
      { month: 'Jan', revenue: 120, margin: 0.2, cost: 90 },
      { month: 'Feb', revenue: 150, margin: 0.25, cost: 100 },
      { month: 'Mar', revenue: 180, margin: 0.3, cost: 110 },
    ],
    x: { key: 'month' },
    series: [
      { key: 'revenue', label: 'Revenue' },
      { key: 'cost', label: 'Cost', type: 'line' as const },
      { key: 'margin', label: 'Margin', type: 'line' as const, axis: 'right' as const },
    ],
    width: 480,
    height: 240,
  }
  assert.equal(composedChartModel(composed).endLabels, undefined)
  const model = composedChartModel({ ...composed, endLabels: true })
  const end = model.endLabels
  const axis = model.rightAxis
  assert.ok(end && axis)
  // Bars end at every band, so only the two lines get a name.
  assert.deepEqual(
    end.labels.map((label) => label.text),
    ['Cost', 'Margin'],
  )
  const right = model.plot.x + model.plot.width
  assert.equal(right + axis.width + end.width, model.width)
  for (const label of end.labels) {
    assert.equal(label.x, right + axis.width + 6)
    const point = lastPoint(model.marks, label.series)
    assert.ok(point?.kind === 'point')
    assert.ok(Math.abs(label.y - point.cy) < 0.01, label.text)
  }
  // No right axis: the names sit just past the plot.
  const left = composedChartModel({
    ...composed,
    series: composed.series.slice(0, 2),
    endLabels: true,
  })
  assert.equal(left.endLabels?.labels[0]?.x, left.plot.x + left.plot.width + 6)
  assert.equal(left.plot.x + left.plot.width + (left.endLabels?.width ?? 0), left.width)
})
