import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { BarChart, HeatmapChart } from './index.tsx'
import type { Mark } from './model.ts'
import { thinBars, thinTiles } from './thin.ts'

const bar = (series: number, datum: number, x: number, y: number, height: number): Mark => ({
  kind: 'bar',
  series,
  datum,
  x,
  y,
  width: 0.3,
  height,
  end: 'top',
})

test('bars thinner than a point become one per series per point column, as far as they reach', () => {
  const line: Mark = { kind: 'line', series: 1, path: 'M0,0' }
  const thinned = thinBars([
    bar(0, 0, 10.1, 50, 50),
    bar(0, 1, 10.4, 20, 80),
    bar(0, 2, 10.7, 70, 30),
    bar(0, 3, 11.0, 90, 10),
    line,
    bar(1, 0, 10.2, 40, 60),
  ])
  assert.deepEqual(thinned, [
    { kind: 'bar', series: 0, datum: 0, x: 10, y: 20, width: 1, height: 80, end: undefined },
    { kind: 'bar', series: 0, datum: 3, x: 11, y: 90, width: 1, height: 10, end: undefined },
    line,
    { kind: 'bar', series: 1, datum: 0, x: 10, y: 40, width: 1, height: 60, end: undefined },
  ])
})

test('bars wide enough to see, and horizontal ones by their height, are kept or thinned across', () => {
  const wide: Mark = { kind: 'bar', series: 0, datum: 0, x: 0, y: 0, width: 4, height: 9 }
  const marks = [wide]
  assert.equal(thinBars(marks), marks, 'nothing thin: the same array')
  const across = thinBars(
    [
      { kind: 'bar', series: 0, datum: 0, x: 0, y: 5.2, width: 40, height: 0.4 },
      { kind: 'bar', series: 0, datum: 1, x: 0, y: 5.6, width: 70, height: 0.4 },
    ],
    true,
  )
  assert.deepEqual(across, [
    { kind: 'bar', series: 0, datum: 0, x: 0, y: 5, width: 70, height: 1, end: undefined },
  ])
})

test('20,000 bars draw a few hundred rects, and the table still has every row', () => {
  const data = Array.from({ length: 20_000 }, (_, i) => ({
    x: `d${i}`,
    a: 100 + 80 * Math.sin(i / 7),
  }))
  const html = renderToStaticMarkup(
    <BarChart
      accessibilityLabel="Bars"
      data={data}
      x={{ key: 'x' }}
      series={[{ key: 'a', label: 'A' }]}
      width={360}
      height={240}
      showTable
    />,
  )
  const svg = html.slice(html.indexOf('<svg'), html.indexOf('</svg>'))
  const bars = [...svg.matchAll(/<rect [^>]*fill="#/g)].length
  assert.ok(bars > 100 && bars <= 360, `${bars} rects for 20,000 bars`)
  assert.equal([...html.matchAll(/<tr/g)].length, 20_001)
})

const tile = (datum: number, x: number, y: number, height: number, level: number): Mark => ({
  kind: 'tile',
  series: 0,
  datum,
  x,
  y,
  width: 12,
  height,
  level,
})

test('cells shorter than a point become one per column per point row, at their mean strength', () => {
  const big = tile(9, 0, 40, 10, 0.5)
  const thinned = thinTiles([
    tile(0, 10, 5.1, 0.25, 0.2),
    tile(1, 30, 5.1, 0.25, 1),
    tile(2, 10, 5.35, 0.25, 0.6),
    tile(3, 10, 6.1, 0.25, 0.3),
    big,
  ])
  assert.deepEqual(thinned, [
    { ...tile(0, 10, 5, 1, 0.4) },
    { ...tile(1, 30, 5, 1, 1) },
    { ...tile(3, 10, 6, 1, 0.3) },
    big,
  ])
  const marks = [big]
  assert.equal(thinTiles(marks), marks, 'nothing thin: the same array')
})

test('a 20,000-cell heatmap draws a few hundred paths and names, and the table still has every row', () => {
  const columns = Array.from({ length: 24 }, (_, h) => ({ key: `h${h}`, label: `${h}:00` }))
  const data = Array.from({ length: 834 }, (_, r) => {
    const row: Record<string, unknown> = { x: `r${r}` }
    for (let h = 0; h < 24; h++) row[`h${h}`] = 100 + 80 * Math.sin((r * 24 + h) / 7)
    return row
  })
  const html = renderToStaticMarkup(
    <HeatmapChart
      accessibilityLabel="Cells"
      data={data}
      x={{ key: 'x' }}
      columns={columns}
      value={{ label: 'A' }}
      width={360}
      height={240}
      showTable
    />,
  )
  const svg = html.slice(html.indexOf('<svg'), html.indexOf('</svg>'))
  const paths = [...svg.matchAll(/<path /g)].length
  assert.ok(paths <= 40, `${paths} paths for 20,016 cells`)
  const texts = [...svg.matchAll(/<text /g)].length
  assert.ok(texts < 60, `${texts} names for 834 rows`)
  const drawn = [...svg.matchAll(/Z/g)].length
  assert.ok(drawn < 24 * 240, `${drawn} cells drawn`)
  assert.equal([...html.matchAll(/<tr/g)].length, 835)
})
