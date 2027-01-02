// The candlestick model: one candle per row from four prices. It is a mark
// of its own because no existing one fits: a bar measures from zero, while
// a candle's body floats between two prices with a wick out to two more.

import {
  barSlots,
  type ChartInput,
  type ChartModel,
  type ChartSeries,
  categoriesOf,
  extent,
  frame,
  type Mark,
  nearest,
  rowValue,
  xTicks,
} from './model.ts'
import { type BandScale, bandScale } from './scale.ts'

/** Which field of a row holds a price, and what to call it when read. */
export interface CandlePrice {
  key: string
  label?: string
}

export interface CandlePrices {
  /** The price at the start of the row's period; the field `open` by default. */
  open?: CandlePrice
  /** The highest price; the field `high` by default. */
  high?: CandlePrice
  /** The lowest price; the field `low` by default. */
  low?: CandlePrice
  /** The price at the end; the field `close` by default. */
  close?: CandlePrice
}

/** What a candlestick chart's model has beyond its marks. */
export interface Candles {
  /** The rows drawn: all four prices given, the high and low around the other two. */
  drawn: number[]
  /** Rows with four prices whose high or low is inside the open and close. */
  invalid: number[]
  /** The key above the plot: which body is which, in words. */
  key: { rising: boolean; label: string; x: number; y: number }[]
}

export type CandlestickModel = ChartModel & { candles: Candles }

/** `series` is the open, high, low and close, in that order. */
export type CandlestickChartInput = ChartInput

/** The four prices as series, so the table and the tooltip read them as any other chart's. */
export function candleSeries({ open, high, low, close }: CandlePrices = {}): ChartSeries[] {
  return [
    { key: open?.key ?? 'open', label: open?.label ?? 'Open' },
    { key: high?.key ?? 'high', label: high?.label ?? 'High' },
    { key: low?.key ?? 'low', label: low?.label ?? 'Low' },
    { key: close?.key ?? 'close', label: close?.label ?? 'Close' },
  ]
}

/**
 * One candle per row, evenly spaced in data order, so a day the market was
 * shut takes no room and a day with a row but no prices leaves its slot
 * empty. A row missing a price, or whose high or low does not bound its
 * open and close, is not drawn: any candle for it would show a price
 * nobody gave. The table still reads what the row holds.
 */
export function candlestickChartModel(input: CandlestickChartInput): CandlestickModel {
  const fontSize = input.fontSize ?? 12
  const categories = categoriesOf(input)
  const values = input.series.map((series) => input.data.map((row) => rowValue(row, series.key)))
  const [opens = [], highs = [], lows = [], closes = []] = values
  const drawn: number[] = []
  const invalid: number[] = []
  for (let datum = 0; datum < input.data.length; datum++) {
    const [open, high, low, close] = [opens[datum], highs[datum], lows[datum], closes[datum]]
    if (open === undefined || high === undefined || low === undefined || close === undefined)
      continue
    if (high >= Math.max(open, close) && low <= Math.min(open, close)) drawn.push(datum)
    else invalid.push(datum)
  }
  // The key is laid out as a series key is, of the two bodies rather than the four prices.
  const keyed: ChartInput = {
    ...input,
    series: [
      { key: 'rising', label: 'Closed higher' },
      { key: 'falling', label: 'Closed lower' },
    ],
  }
  const bounds = [drawn.map((datum) => lows[datum]), drawn.map((datum) => highs[datum])]
  const { plot, y, yTicks, references, legend } = frame(keyed, extent(bounds, false))
  const band: BandScale<number> = bandScale(
    input.data.map((_, i) => i),
    [plot.x, plot.x + plot.width],
    { paddingInner: 0.2, paddingOuter: 0.1 },
  )
  const centers = input.data.map((_, i) => (band(i) as number) + band.bandwidth / 2)
  const marks: Mark[] = drawn.map((datum) => {
    const slot = barSlots(band(datum) as number, band.bandwidth, 1, input.bar)
    return {
      kind: 'candle',
      series: 0,
      datum,
      x: slot.at(0),
      width: slot.size,
      open: y(opens[datum] as number),
      high: y(highs[datum] as number),
      low: y(lows[datum] as number),
      close: y(closes[datum] as number),
    }
  })
  return {
    width: input.width,
    height: input.height,
    plot,
    categories,
    values,
    marks,
    xTicks: xTicks(categories, centers, band.step, fontSize, input.width),
    yTicks,
    references,
    centers,
    datumAt: nearest(centers),
    candles: {
      drawn,
      invalid,
      key: legend.map(({ series, label, x, y }) => ({ rising: series === 0, label, x, y })),
    },
  }
}
