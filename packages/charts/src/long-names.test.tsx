import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  BarChart,
  FunnelChart,
  HeatmapChart,
  LineChart,
  PieChart,
  RadarChart,
  RadialBarChart,
  SankeyChart,
} from './index.tsx'
import { estimateTextWidth, fitText } from './model.ts'

// The width of a phone, where names like these took all of it (#2558).
const name = 'I could not find anything like what I was looking for in the shop'
const data = [
  { why: name, votes: 42, from: 'All' },
  { why: 'Delivery was too expensive', votes: 31, from: 'All' },
  { why: 'Other', votes: 9, from: 'All' },
]
const frame = { accessibilityLabel: 'Why', data, width: 320, height: 220 }
const x = { key: 'why' }
const series = [{ key: 'votes', label: 'Votes' }]
const value = { key: 'votes', label: 'Votes' }

const charts = {
  bar: <BarChart {...frame} x={x} series={series} />,
  'horizontal bar': <BarChart {...frame} x={x} series={series} horizontal />,
  line: <LineChart {...frame} x={x} series={series} />,
  heatmap: <HeatmapChart {...frame} x={x} columns={series} value={{ label: 'Votes' }} />,
  radar: <RadarChart {...frame} x={x} series={series} />,
  'radial bar': <RadialBarChart {...frame} x={x} series={series} />,
  funnel: <FunnelChart {...frame} x={x} value={value} />,
  pie: <PieChart {...frame} x={x} value={value} />,
  sankey: <SankeyChart {...frame} source="from" target="why" value={value} />,
}

for (const [kind, chart] of Object.entries(charts))
  test(`a ${kind} chart cuts a long name in the drawing, and the table keeps it`, () => {
    const html = renderToStaticMarkup(chart)
    const svg = html.slice(html.indexOf('<svg'), html.indexOf('</svg>'))
    assert.match(svg, />I [^<]*…</)
    assert.ok(!svg.includes(name))
    assert.ok(html.replace(svg, '').includes(name))
    assert.match(svg, />Other</, 'the other names are still drawn')
  })

test('half the width is left for horizontal bars', () => {
  const html = renderToStaticMarkup(charts['horizontal bar'])
  const ends = [...html.matchAll(/<line x1="([^"]+)"[^>]*y1="([^"]+)"[^>]*/g)].map((match) =>
    Number(match[1]),
  )
  assert.ok(Math.max(...ends) - Math.min(...ends) > 120, String(ends))
})

test('a name is cut only when it does not fit', () => {
  assert.equal(fitText('Other', 36, 12), 'Other')
  const cut = fitText('Delivery', 40, 12)
  assert.equal(cut, 'Del…')
  assert.ok(estimateTextWidth(cut, 12) <= 40)
})
