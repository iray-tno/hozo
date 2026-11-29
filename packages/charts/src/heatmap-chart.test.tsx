import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { DEFAULT_PALETTE, HeatmapChart, pivotRows } from './index.tsx'

const records = [
  { day: 'Mon', hour: '0:00', visits: 0 },
  { day: 'Mon', hour: '1:00', visits: 5 },
  { day: 'Mon', hour: '2:00', visits: 10 },
  { day: 'Tue', hour: '0:00', visits: 2 },
  { day: 'Tue', hour: '2:00', visits: 8 },
]
const { data, columns } = pivotRows(records, { row: 'day', column: 'hour', value: 'visits' })

const html = renderToStaticMarkup(
  <HeatmapChart
    accessibilityLabel="Visits by hour"
    data={data}
    x={{ key: 'day', label: 'Day' }}
    columns={columns}
    value={{ label: 'Visits' }}
    width={320}
    height={140}
  />,
)

test('a cell per value, in the palette’s first colour at its strength', () => {
  const tiles = [...html.matchAll(/<rect [^>]*rx="2" fill="([^"]+)" fill-opacity="([^"]+)"/g)].map(
    (match) => [match[1], Number(match[2])],
  )
  // Five cells and the scale's five steps; the cell with no value is not drawn.
  assert.equal(tiles.length, 10)
  assert.ok(tiles.every(([fill]) => fill === DEFAULT_PALETTE[0]))
  const cells = tiles.slice(0, 5).map(([, opacity]) => opacity)
  assert.deepEqual(cells, [0.12, 0.56, 1, 0.296, 0.824])
})

test('the rows and columns are named on the drawing', () => {
  for (const name of ['Mon', 'Tue', '0:00', '1:00', '2:00', '>0<', '>10<'])
    assert.match(html, new RegExp(name.startsWith('>') ? name : `>${name}</text>`))
})

test('the table is the grid: a column per column and a row per row', () => {
  const table = html.slice(html.indexOf('<table'))
  const headers = [...table.matchAll(/<th scope="col"[^>]*>([^<]*)</g)].map((match) => match[1])
  assert.deepEqual(headers, ['Day', '0:00', '1:00', '2:00'])
  const rows = [...table.matchAll(/<th scope="row"[^>]*>([^<]*)</g)].map((match) => match[1])
  assert.deepEqual(rows, ['Mon', 'Tue'])
  assert.match(table, /Tue<\/th><td[^>]*>2<\/td><td[^>]*>No value<\/td><td[^>]*>8<\/td>/)
})

test('the summary gives the grid’s size, and where the extremes are', () => {
  assert.match(html, /2 rows by 3 columns, Mon to Tue and 0:00 to 2:00\./)
  assert.match(html, /Visits: lowest 0 at Mon, 0:00, highest 10 at Mon, 2:00, 1 without a value\./)
})
