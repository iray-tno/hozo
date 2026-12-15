// The colour a platform reads from around the chart, where an SVG's
// `currentColor` does not inherit it, is the axes' default and no more.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { barChart } from './cartesian-charts.tsx'
import { type ChartBoxComponentProps, createChartKit } from './charts.tsx'

const Box = ({ width, children }: ChartBoxComponentProps) => <>{children(width ?? 320)}</>
const common = {
  accessibilityLabel: 'Orders',
  data: [{ month: 'Jan', online: 120 }],
  x: { key: 'month' },
  series: [{ key: 'online', label: 'Online' }],
  width: 320,
  height: 200,
}

function labelFills(surrounding: string | undefined, textColor?: string) {
  const kit = createChartKit(Box, undefined, undefined, undefined, () => surrounding)
  const BarChart = barChart(kit)
  const html = renderToStaticMarkup(<BarChart {...common} textColor={textColor} />)
  const fills = [...html.matchAll(/<text [^>]*fill="([^"]+)"/g)].map((match) => match[1])
  assert.ok(fills.length > 0, html)
  return [...new Set(fills)]
}

test('the surrounding colour is the default, under textColor and over currentColor', () => {
  assert.deepEqual(labelFills('#e2e8f0'), ['#e2e8f0'])
  assert.deepEqual(labelFills('#e2e8f0', '#ff0000'), ['#ff0000'])
  assert.deepEqual(labelFills(undefined), ['currentColor'])
})
