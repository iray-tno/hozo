// A large chart draws its bars, dots and cells as a path per fill, not an
// element each: on Native each element is a view, and 20,000 of them took
// seconds to first draw (docs/measurements/charts-scale.md).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { BATCH_FROM } from './chart-svg.tsx'
import { BarChart, HeatmapChart, ScatterChart } from './index.tsx'

const svgOf = (html: string) => html.slice(html.indexOf('<svg'), html.indexOf('</svg>'))
const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ i, x: `d${i}`, a: 100 + 80 * Math.sin(i / 7) }))

test('below the threshold each bar is its own element; from it, one path per series', () => {
  const draw = (n: number) =>
    svgOf(
      renderToStaticMarkup(
        <BarChart
          accessibilityLabel="Bars"
          data={rows(n)}
          x={{ key: 'x' }}
          series={[{ key: 'a', label: 'A' }]}
          width={360}
          height={240}
          animate={false}
        />,
      ),
    )
  const small = draw(BATCH_FROM - 1)
  assert.equal([...small.matchAll(/<path d="M/g)].length, BATCH_FROM - 1)
  const large = draw(BATCH_FROM)
  const paths = [...large.matchAll(/<path d="(M[^"]*)"/g)].map((match) => match[1] ?? '')
  assert.equal(paths.length, 1, 'every bar in one path')
  assert.equal(paths[0]?.split('Z').length, BATCH_FROM + 1, 'a closed outline per bar')
})

test('a large scatter draws its dots as one path', () => {
  const svg = svgOf(
    renderToStaticMarkup(
      <ScatterChart
        accessibilityLabel="Dots"
        data={rows(1500)}
        x={{ key: 'i' }}
        name={{ key: 'x' }}
        series={[{ key: 'a', label: 'A' }]}
        width={360}
        height={240}
      />,
    ),
  )
  assert.equal([...svg.matchAll(/<circle/g)].length, 0)
  const dots = [...svg.matchAll(/<path d="([^"]*)"/g)].filter((match) => match[1]?.includes('a4,4'))
  assert.equal(dots.length, 1)
  assert.equal(dots[0]?.[1]?.split('Z').length, 1501)
})

test('a large heatmap draws a path per strength, each cell once', () => {
  const columns = Array.from({ length: 24 }, (_, h) => ({ key: `h${h}`, label: `${h}:00` }))
  const data = Array.from({ length: 50 }, (_, r) => {
    const row: Record<string, unknown> = { x: `r${r}` }
    for (let h = 0; h < 24; h++) row[`h${h}`] = (r * 24 + h) % 97
    return row
  })
  const svg = svgOf(
    renderToStaticMarkup(
      <HeatmapChart
        accessibilityLabel="Cells"
        data={data}
        x={{ key: 'x' }}
        columns={columns}
        value={{ label: 'A' }}
        width={360}
        height={240}
      />,
    ),
  )
  const cells = [...svg.matchAll(/<path d="([^"]*)"[^>]*fill-opacity="([^"]+)"/g)]
  assert.ok(cells.length > 1 && cells.length <= 33, `${cells.length} paths, at most 33 strengths`)
  const outlines = cells.reduce((sum, match) => sum + (match[1]?.split('Z').length ?? 1) - 1, 0)
  assert.equal(outlines, 1200, 'each of the 1,200 cells drawn once')
  const opacities = cells.map((match) => Number(match[2]))
  assert.equal(new Set(opacities).size, opacities.length, 'one path per strength')
})
