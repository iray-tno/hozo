// A screen re-rendering around a chart, with the chart's props unchanged in
// value, leaves its model, its table and its marks as they were. On a
// device that re-render rebuilt all three, 200-930 ms at 1,000 rows and
// more (docs/measurements/charts-scale.md).

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import type { ReactNode } from 'react'
import { barChart, lineChart } from './cartesian-charts.tsx'
import { type ChartBoxComponentProps, createChartKit, sameProps } from './charts.tsx'
import { pieChart } from './pie-chart.tsx'

const require = createRequire(import.meta.url)
const testRenderer = require('react-test-renderer') as {
  act(callback: () => void | Promise<void>): Promise<void>
  create(node: ReactNode): { update(node: ReactNode): void; unmount(): void }
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** A box that draws at its fixed width and keeps what each render handed it. */
function recordingCharts() {
  const seen: { table: ReactNode; drawing: ReactNode }[] = []
  function Box({ width, children, table }: ChartBoxComponentProps) {
    const drawing = children(width ?? 320)
    seen.push({ table, drawing })
    return (
      <>
        {drawing}
        {table}
      </>
    )
  }
  const kit = createChartKit(Box)
  return {
    seen,
    charts: { BarChart: barChart(kit), LineChart: lineChart(kit), PieChart: pieChart(kit) },
  }
}

const data = [
  { month: 'Jan', online: 120, store: 80 },
  { month: 'Feb', online: 200, store: 60 },
]
const x = { key: 'month' }
const series = [
  { key: 'online', label: 'Online' },
  { key: 'store', label: 'In store' },
]

test('sameProps compares each value by identity, and the keys present', () => {
  assert.equal(sameProps({ data, x }, { data, x }), true)
  assert.equal(sameProps({ data, x }, { data, x: { key: 'month' } }), false)
  assert.equal(sameProps({ data }, { data, x }), false)
  assert.equal(sameProps({ data, x: undefined }, { data, y: undefined }), false)
})

for (const kind of ['BarChart', 'LineChart', 'PieChart'] as const) {
  test(`a ${kind} keeps its table and marks when re-rendered with the same props`, async () => {
    const { seen, charts } = recordingCharts()
    const Chart = charts[kind] as (props: Record<string, unknown>) => ReactNode
    const props = kind === 'PieChart' ? { value: { key: 'online', label: 'Online' } } : { series }
    // A new props object each time, with an inline brush option, as a screen writes it.
    const draw = (rows = data) => (
      <Chart
        accessibilityLabel="Sales"
        data={rows}
        x={x}
        width={320}
        height={200}
        {...props}
        brush={kind === 'LineChart' ? { height: 30 } : undefined}
      />
    )
    let root: ReturnType<typeof testRenderer.create> | undefined
    await testRenderer.act(() => {
      root = testRenderer.create(draw())
    })
    const first = seen.at(-1)
    await testRenderer.act(() => root?.update(draw()))
    const again = seen.at(-1)
    assert.ok(first && again && first !== again, 'the box rendered twice')
    assert.equal(again.table, first.table, 'the same table element, so the model was kept')
    assert.ok(again.table !== null, 'a table at this size')
    // The drawing is a new element, but a memoised one with the same props.
    const drawingProps = (node: ReactNode) => (node as { props: Record<string, unknown> }).props
    assert.equal(sameProps(drawingProps(again.drawing), drawingProps(first.drawing)), true)

    await testRenderer.act(() =>
      root?.update(draw([...data, { month: 'Mar', online: 90, store: 40 }])),
    )
    assert.notEqual(seen.at(-1)?.table, first.table, 'new data builds a new table')
    await testRenderer.act(() => root?.unmount())
  })
}
