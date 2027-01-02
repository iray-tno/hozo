import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { datumSentence } from './active.ts'
import { candleSeries, candlestickChartModel } from './candlestick.ts'
import { BarChart, CandlestickChart, ChartSync } from './index.tsx'
import { barChartModel, type Mark } from './model.ts'
import { interpolateModel } from './motion.ts'
import { candlePath, isRising } from './shape.ts'
import { chartSummary } from './summary.ts'
import { thinCandles } from './thin.ts'

type Candle = Extract<Mark, { kind: 'candle' }>

// Friday to Tuesday: the weekend has no rows, and each kind of row a feed can hold follows.
const rows = [
  { day: '2026-09-04', open: 10, high: 14, low: 9, close: 13, volume: 500 },
  { day: '2026-09-07', open: 13, high: 15, low: 8, close: 9, volume: null },
  { day: '2026-09-08', open: 9, high: 11, low: 7, close: 9, volume: 300 },
  { day: '2026-09-09', open: null, high: null, low: null, close: null, volume: 0 },
  { day: '2026-09-10', open: 9, high: 9.5, low: 8, close: 12, volume: 700 },
  { day: '2026-09-11', open: 9, high: 99, low: 1, close: null, volume: 200 },
]
const x = { key: 'day', type: 'time' } as const
const series = candleSeries()
const input = { data: rows, x, series, width: 600, height: 240 }
const candlesOf = (marks: Mark[]) => marks.filter((mark): mark is Candle => mark.kind === 'candle')

test('a row is drawn only with four prices, the high and low around the other two', () => {
  const model = candlestickChartModel(input)
  const candles = candlesOf(model.marks)
  assert.deepEqual(model.candles.drawn, [0, 1, 2])
  assert.deepEqual(model.candles.invalid, [4])
  assert.deepEqual(
    candles.map((mark) => mark.datum),
    [0, 1, 2],
  )
  for (const mark of candles) {
    assert.ok(mark.high <= Math.min(mark.open, mark.close), 'y runs down')
    assert.ok(mark.low >= Math.max(mark.open, mark.close))
  }
  assert.deepEqual(candles.map(isRising), [true, false, true])
  const labels = model.yTicks.map((tick) => Number(tick.label))
  assert.ok(Math.max(...labels) <= 16, `an undrawn high of 99 widened the axis: ${labels}`)
  assert.ok(Math.min(...labels) >= 5, `the axis does not run to zero: ${labels}`)
})

test('the values stay as given, and a reader hears what is missing or wrong', () => {
  const model = candlestickChartModel(input)
  assert.equal(model.values[3]?.[4], 12)
  assert.match(datumSentence(model, series, 0), /Open: 10\. High: 14\. Low: 9\. Close: 13\.$/)
  assert.match(datumSentence(model, series, 5), /Open: 9\. High: 99\. Low: 1\. Close: No value\.$/)
  const summary = chartSummary(model, series, (value) => `$${value}`)
  assert.match(summary, /^6 categories, /)
  assert.match(summary, /Opened at \$10, closed at \$9\. Highest \$15 at .*7.*, lowest \$7 at .*8/)
  assert.match(summary, /1 closed higher, 1 lower, 1 unchanged\. 2 without all four prices\./)
  assert.match(summary, /1 not drawn, as the high and low do not contain the open and close\.$/)
})

test('no rows, and rows with no candle among them, are an empty chart', () => {
  for (const data of [[], rows.slice(3, 4)]) {
    const model = candlestickChartModel({ ...input, data })
    assert.equal(candlesOf(model.marks).length, 0)
    assert.ok(model.yTicks.every((tick) => Number.isFinite(tick.position)))
  }
  const empty = candlestickChartModel({ ...input, data: rows.slice(3, 4) })
  assert.match(chartSummary(empty, series), /No candles\. 1 without all four prices\.$/)
})

test('a day without trading takes no room, and the volume bars stand under their candles', () => {
  const margin = { left: 56, right: 12 }
  const price = candlestickChartModel({ ...input, margin })
  const steps = price.centers.slice(1).map((center, i) => center - (price.centers[i] as number))
  for (const step of steps) assert.ok(Math.abs(step - (steps[0] as number)) < 1e-9)
  const volume = barChartModel({
    data: rows,
    x,
    series: [{ key: 'volume', label: 'Volume' }],
    width: 600,
    height: 90,
    margin,
  })
  assert.deepEqual(volume.centers, price.centers)
  assert.deepEqual(volume.categories, price.categories)
})

test('a rising body is hollow with the wick outside it, and a level one is a line', () => {
  const mark: Candle = {
    kind: 'candle',
    series: 0,
    datum: 0,
    x: 10,
    width: 11.5,
    open: 50,
    high: 20,
    low: 80,
    close: 30,
  }
  assert.equal(candlePath(mark), 'M10.75,30h10v20h-10ZM15.75,20V30M15.75,50V80')
  assert.match(candlePath({ ...mark, close: 50 }), /^M10\.75,50h10v0h-10Z/)
})

test('direction is drawn by fill before colour, and colours are the caller’s to set', () => {
  const draw = (props: object) => {
    const html = renderToStaticMarkup(
      <CandlestickChart
        accessibilityLabel="Price"
        data={rows}
        x={x}
        width={600}
        height={240}
        {...props}
      />,
    )
    return [...html.matchAll(/<path d="M[^"]*Z[^"]*" fill="([^"]*)" stroke="([^"]*)"/g)].map(
      (match) => [match[1], match[2]],
    )
  }
  const plain = draw({})
  const color = plain[0]?.[1]
  assert.deepEqual(plain, [
    ['none', color],
    [color, color],
    ['none', color],
  ])
  assert.deepEqual(draw({ risingColor: '#0a0', fallingColor: '#a00' }), [
    ['none', '#0a0'],
    ['#a00', '#a00'],
    ['none', '#0a0'],
  ])
})

test('the same day is active in both panes, and the two tables hold all five values', () => {
  const html = renderToStaticMarkup(
    <ChartSync category={candlestickChartModel(input).categories[0]}>
      <CandlestickChart
        accessibilityLabel="Price"
        data={rows}
        x={x}
        width={600}
        height={240}
        close={{ key: 'close', label: 'Last' }}
      />
      <BarChart
        accessibilityLabel="Volume"
        data={rows}
        x={x}
        series={[{ key: 'volume', label: 'Volume' }]}
        width={600}
        height={90}
      />
    </ChartSync>,
  )
  assert.equal([...html.matchAll(/<text[^>]*font-weight="bold"/g)].length, 2)
  for (const name of ['Open', 'High', 'Low', 'Last', 'Volume'])
    assert.match(html, new RegExp(`<th[^>]*>${name}</th>`))
  assert.match(html, /Closed higher/)
})

test('candles thinner than a point join into the one candle of their period', () => {
  const thin = (datum: number, x: number, prices: number[]): Candle => {
    const [open, high, low, close] = prices as [number, number, number, number]
    return { kind: 'candle', series: 0, datum, x, width: 0.3, open, high, low, close }
  }
  const marks = [
    thin(0, 4.1, [50, 40, 60, 45]),
    thin(1, 4.5, [45, 20, 55, 30]),
    thin(2, 4.9, [30, 25, 90, 70]),
    thin(3, 5.3, [70, 60, 80, 65]),
  ]
  assert.deepEqual(thinCandles(marks), [
    { ...marks[0], x: 4, width: 1, high: 20, low: 90, close: 70 },
    { ...marks[3], x: 5, width: 1 },
  ])
  assert.equal(marks[0]?.close, 45, 'the model keeps its own')
  const wide = [{ ...(marks[0] as Candle), width: 6 }]
  assert.equal(thinCandles(wide), wide)
})

test('new prices move the candle that was there', () => {
  const from = candlestickChartModel(input)
  const to = candlestickChartModel({ ...input, data: [{ ...rows[0], close: 11 }] })
  const half = candlesOf(interpolateModel(from, to, 0.5).marks)[0] as Candle
  const [a, b] = [candlesOf(from.marks)[0] as Candle, candlesOf(to.marks)[0] as Candle]
  assert.ok(Math.abs(half.close - (a.close + b.close) / 2) < 1e-9)
})
