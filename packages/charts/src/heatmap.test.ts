import assert from 'node:assert/strict'
import { test } from 'node:test'
import { datumSentence } from './active.ts'
import { cellLevel, gridStep, heatmapChartModel, heatmapSeries, pivotRows } from './heatmap.ts'

const columns = [
  { key: 'h0', label: '0:00' },
  { key: 'h1', label: '1:00' },
  { key: 'h2', label: '2:00' },
]
const data = [
  { day: 'Mon', h0: 0, h1: 5, h2: 10 },
  { day: 'Tue', h0: 2, h1: null, h2: 8 },
]
const model = heatmapChartModel({
  data,
  x: { key: 'day' },
  columns,
  value: { label: 'Visits' },
  width: 300,
  height: 120,
})

test('a datum per cell in reading order, named by its row and column', () => {
  assert.deepEqual(model.categories, [
    'Mon, 0:00',
    'Mon, 1:00',
    'Mon, 2:00',
    'Tue, 0:00',
    'Tue, 1:00',
    'Tue, 2:00',
  ])
  assert.deepEqual(model.values, [[0, 5, 10, 2, undefined, 8]])
  assert.deepEqual(model.grid.rows, ['Mon', 'Tue'])
  assert.deepEqual(model.grid.columns, ['0:00', '1:00', '2:00'])
  assert.equal(
    datumSentence(model, heatmapSeries({ label: 'Visits' }), 2),
    'Mon, 2:00. Visits: 10.',
  )
  assert.equal(
    datumSentence(model, heatmapSeries({ label: 'Visits' }), 4),
    'Tue, 1:00. Visits: No value.',
  )
})

test('each cell is drawn as strong as its value, and a gap is not drawn', () => {
  const tiles = model.marks.filter((mark) => mark.kind === 'tile')
  assert.equal(tiles.length, 5, 'no cell for the missing value')
  assert.deepEqual(
    tiles.map((tile) => [tile.datum, tile.level]),
    [
      [0, 0],
      [1, 0.5],
      [2, 1],
      [3, 0.2],
      [5, 0.8],
    ],
  )
  // Cells tile the plot in a grid, a gap apart, inside it.
  for (const tile of tiles) {
    assert.ok(tile.x >= model.plot.x && tile.x + tile.width <= model.plot.x + model.plot.width)
    assert.ok(tile.y >= model.plot.y && tile.y + tile.height <= model.plot.y + model.plot.height)
  }
  const [first, second] = tiles
  assert.ok(first && second && second.x > first.x + first.width, 'a gap between neighbours')
  assert.equal(first?.y, second?.y)
})

test('a fixed domain sets the scale, and a value beyond it is drawn at the end', () => {
  assert.equal(cellLevel(15, [0, 10]), 1)
  assert.equal(cellLevel(-1, [0, 10]), 0)
  assert.equal(cellLevel(3, [3, 3]), 1, 'one value everywhere is drawn at full strength')
  const fixed = heatmapChartModel({
    data,
    x: { key: 'day' },
    columns,
    value: { label: 'Visits', domain: [0, 20], format: (value) => `${value} v` },
    width: 300,
    height: 120,
  })
  assert.deepEqual(fixed.grid.domain, [0, 20])
  assert.equal(fixed.marks.find((mark) => mark.kind === 'tile' && mark.datum === 2)?.kind, 'tile')
  assert.equal(fixed.grid.scale.low.text, '0 v')
  assert.equal(fixed.grid.scale.high.text, '20 v')
  assert.deepEqual(
    fixed.grid.scale.steps.map((step) => step.level),
    [0, 0.25, 0.5, 0.75, 1],
  )
})

test('the point under a cell finds it, and outside the grid none', () => {
  const tile = model.marks.find((mark) => mark.kind === 'tile' && mark.datum === 5)
  assert.ok(tile?.kind === 'tile')
  assert.equal(model.datumAt(tile.x + tile.width / 2, tile.y + tile.height / 2), 5)
  assert.equal(model.datumAt(0, 0), -1)
  assert.equal(model.datumAt(model.plot.x + model.plot.width + 1, model.plot.y + 1), -1)
})

test('names: rows left of the grid, columns under it, thinned where they would touch', () => {
  assert.deepEqual(
    model.grid.rowLabels.map((label) => label.text),
    ['Mon', 'Tue'],
  )
  assert.ok(model.grid.rowLabels.every((label) => label.x < model.plot.x))
  assert.deepEqual(
    model.grid.columnLabels.map((label) => label.text),
    ['0:00', '1:00', '2:00'],
  )
  const hours = Array.from({ length: 24 }, (_, h) => ({ key: `h${h}`, label: `${h}:00` }))
  const narrow = heatmapChartModel({
    data: [{ day: 'Mon' }],
    x: { key: 'day' },
    columns: hours,
    value: { label: 'Visits' },
    width: 240,
    height: 80,
  })
  const tall = heatmapChartModel({
    data: Array.from({ length: 100 }, (_, i) => ({ day: `d${i}` })),
    x: { key: 'day' },
    columns: hours,
    value: { label: 'Visits' },
    width: 240,
    height: 200,
  })
  const rows = tall.grid.rowLabels
  assert.ok(rows.length < 20 && rows.length > 1, `${rows.length} of 100 row names fit`)
  assert.ok((rows[1]?.y ?? 0) - (rows[0]?.y ?? 0) >= 12 * 1.4, 'a line apart')
  const shown = narrow.grid.columnLabels.map((label) => label.column)
  assert.ok(shown.length < 24 && shown.length > 1, `${shown.length} of 24 names fit`)
  assert.equal(shown[0], 0)
  const step = (shown[1] ?? 0) - (shown[0] ?? 0)
  assert.ok(
    shown.every((column, i) => column === i * step),
    'evenly spaced',
  )
})

test('Right and Left read on across rows; Down and Up keep the column', () => {
  // 2 rows of 3.
  assert.equal(gridStep('ArrowRight', undefined, 2, 3), 0)
  assert.equal(gridStep('ArrowLeft', undefined, 2, 3), 5)
  assert.equal(gridStep('ArrowRight', 2, 2, 3), 3, 'the end of a row runs on to the next')
  assert.equal(gridStep('ArrowLeft', 3, 2, 3), 2)
  assert.equal(gridStep('ArrowRight', 5, 2, 3), 5, 'and stops at the last cell')
  assert.equal(gridStep('ArrowDown', 1, 2, 3), 4)
  assert.equal(gridStep('ArrowDown', 4, 2, 3), 4)
  assert.equal(gridStep('ArrowUp', 4, 2, 3), 1)
  assert.equal(gridStep('Home', 4, 2, 3), 3)
  assert.equal(gridStep('End', 3, 2, 3), 5)
  assert.equal(gridStep('PageDown', 0, 20, 3), 6, 'a tenth of the rows')
  assert.equal(gridStep('Enter', 0, 2, 3), undefined)
  assert.equal(gridStep('ArrowRight', undefined, 0, 3), undefined)
})

test('long records pivot into rows and columns, in first-seen order', () => {
  const pivoted = pivotRows(
    [
      { day: 'Mon', hour: '0:00', visits: 1 },
      { day: 'Mon', hour: '1:00', visits: 2 },
      { day: 'Tue', hour: '1:00', visits: 3 },
      { day: 'Tue', hour: '0:00', visits: 4 },
      { day: 'Wed', hour: '2:00', visits: 5 },
      { day: 'Wed', hour: '2:00', visits: 6 },
    ],
    { row: 'day', column: 'hour', value: 'visits' },
  )
  assert.deepEqual(pivoted.columns, [
    { key: 'c0', label: '0:00' },
    { key: 'c1', label: '1:00' },
    { key: 'c2', label: '2:00' },
  ])
  assert.deepEqual(pivoted.data, [
    { day: 'Mon', c0: 1, c1: 2 },
    { day: 'Tue', c1: 3, c0: 4 },
    { day: 'Wed', c2: 6 },
  ])
  const grid = heatmapChartModel({
    ...pivoted,
    x: { key: 'day' },
    value: { label: 'Visits' },
    width: 300,
    height: 120,
  })
  assert.deepEqual(grid.values, [[1, 2, undefined, 4, 3, undefined, undefined, undefined, 6]])
})
