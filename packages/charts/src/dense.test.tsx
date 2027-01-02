import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brushModel } from './brush.ts'
import { areaChartModel, lineChartModel, type Mark } from './model.ts'
import { canMove, interpolateModel } from './motion.ts'
import { lazyNames } from './names.ts'
import { chartSummary } from './summary.ts'
import { DENSE_FROM, type Placed, thinLine } from './thin.ts'

const N = 20_000
const series = [{ key: 'v', label: 'Load' }]
const rows = (n = N) =>
  Array.from({ length: n }, (_, i) => ({
    at: Date.UTC(2026, 0, 1) + i * 60_000,
    v: i === 7_001 ? 500 : i > 12_000 && i < 12_600 ? null : 100 + 50 * Math.sin(i / 7),
  }))
const input = {
  data: rows(),
  x: { key: 'at', type: 'time' as const },
  series,
  width: 800,
  height: 300,
}
const line = (marks: Mark[]) => {
  const mark = marks.find((mark) => mark.kind === 'line')
  assert.ok(mark?.kind === 'line')
  return mark
}
const numbers = (path: string) =>
  path
    .split(/[MLC]/)
    .slice(1)
    .map((pair) => pair.split(',').map(Number))

test("a dense line keeps every column's extremes, its ends and its gaps", () => {
  const points: (Placed | undefined)[] = Array.from({ length: N }, (_, i) =>
    i % 997 === 0 ? undefined : [(i / N) * 100, Math.sin(i * 1.7) * i, -i],
  )
  const kept = thinLine(points, 100)
  assert.ok(kept.length < points.length / 10)
  const spans = (all: readonly (Placed | undefined)[]) => {
    const columns = new Map<number, number[]>()
    for (const point of all)
      if (point) {
        const [x, y0, y1] = point as [number, number, number]
        const at = Math.floor(x / 0.5)
        const span = columns.get(at) ?? [y0, y0, y1, y1]
        columns.set(at, [
          Math.min(span[0] as number, y0),
          Math.max(span[1] as number, y0),
          Math.min(span[2] as number, y1),
          Math.max(span[3] as number, y1),
        ])
      }
    return [...columns]
  }
  assert.deepEqual(spans(kept), spans(points))
  const gaps = (all: readonly unknown[]) => all.filter((point) => !point).length
  assert.equal(gaps(kept), gaps(points))
  assert.equal(kept.at(-1), points.at(-1))
  const order = kept.flatMap((point) => (point ? [points.indexOf(point)] : []))
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  )
})

test('a line with few enough values is drawn through every one', () => {
  const points: Placed[] = Array.from({ length: 100 * DENSE_FROM }, (_, i) => [i / DENSE_FROM, i])
  assert.equal(thinLine(points, 100), points)
  assert.equal(line(lineChartModel({ ...input, data: rows(1000) }).marks).dense, undefined)
})

test('thinning changes the drawing and nothing a reader is told', () => {
  const model = lineChartModel(input)
  const mark = line(model.marks)
  assert.equal(mark.dense, true)
  assert.equal(mark.path.split('M').length - 1, 2, 'broken once, at the gap')
  const spike = model.marks.find((mark) => mark.kind === 'point' && mark.datum === 7_001)
  assert.ok(spike?.kind === 'point')
  assert.ok(numbers(mark.path).some(([, y]) => Math.abs((y as number) - spike.cy) < 0.01))
  assert.equal(model.marks.filter((mark) => mark.kind === 'point').length, N - 599)
  assert.equal(model.values[0]?.length, N)
  assert.equal(model.datumAt(model.centers[7_001] as number), 7_001)
  const area = areaChartModel({ ...input, curve: 'monotone' }).marks[0]
  assert.ok(area?.kind === 'area' && area.dense && !area.path.includes('C'))
  const overview = brushModel(
    input.data.map((row) => row.v ?? undefined),
    { start: 0, end: 9 },
    800,
    40,
  )
  assert.ok(numbers(overview.overview).length < 800 * DENSE_FROM)
})

test('dates are written for the rows that are read, and once', () => {
  let written = 0
  const names = lazyNames(5, (i) => {
    written++
    return `row ${i}`
  })
  assert.equal(names.at(3), 'row 3')
  assert.equal(names.at(-2), 'row 3')
  assert.equal(names.at(5), undefined)
  assert.equal(written, 1)
  assert.equal(names.indexOf('row 4'), 4)
  assert.equal(names.indexOf('nowhere'), -1)
  assert.deepEqual(names.all(), ['row 0', 'row 1', 'row 2', 'row 3', 'row 4'])
  assert.equal(written, 5)
})

test('a time axis keeps its dates unwritten through a summary and a move', (t) => {
  const format = t.mock.getter(Intl.DateTimeFormat.prototype, 'format')
  const model = lineChartModel(input)
  chartSummary(model, series, undefined, true)
  const mid = interpolateModel(model, lineChartModel({ ...input, data: rows(N - 1) }), 0.5)
  assert.ok(format.mock.callCount() < 100, `${format.mock.callCount()} dates written`)
  assert.equal(mid.categories.length, N - 1)
  assert.equal(mid.categories[1], 'Jan 1, 2026, 00:01')
})

test('only what is drawn moves, and a dense line alone does not', () => {
  const small = (v: number) =>
    lineChartModel({ ...input, data: rows(50).map((row) => ({ ...row, v: (row.v ?? 0) * v })) })
  const scaled = (v: number) => ({ ...small(v) })
  const [from, to] = [scaled(1), lineChartModel({ ...input, data: rows(50).reverse() })]
  const drawn = (mark: Mark) => mark.kind !== 'point' || mark.datum === 3
  const mid = interpolateModel(from, to, 0.5, drawn)
  assert.notEqual(line(mid.marks).path, line(to.marks).path)
  const point = (marks: Mark[], datum: number) =>
    marks.find((mark) => mark.kind === 'point' && mark.datum === datum)
  assert.equal(point(mid.marks, 4), point(to.marks, 4), 'left where it is going')
  assert.notDeepEqual(point(mid.marks, 3), point(to.marks, 3), 'the one under the tooltip moves')
  assert.equal(canMove(to, drawn), true)
  const dense = lineChartModel(input)
  assert.equal(canMove(dense, drawn), false, 'nor does the point under the tooltip leave it')
  assert.equal(canMove(dense), false)
  assert.equal(interpolateModel(from, dense, 0.5, drawn).marks[0], dense.marks[0])
})
