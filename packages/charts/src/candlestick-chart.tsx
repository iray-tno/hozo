import { useMemo } from 'react'
import { type CandlestickChartInput, candleSeries, candlestickChartModel } from './candlestick.ts'
import type { Brushable, CandlestickChartProps, ChartKit, Common } from './charts.tsx'

type Drawn = Common & Brushable & Pick<CandlestickChartProps, 'risingColor' | 'fallingColor'>

export function candlestickChart(kit: ChartKit) {
  const Candles = kit.brushable<Drawn>(
    ({ risingColor, fallingColor, ...props }) => ({
      props,
      colors: [risingColor, fallingColor],
      model: (width, theme) => {
        const input: CandlestickChartInput = { ...props, width, bar: theme.bar }
        return candlestickChartModel(input)
      },
    }),
    // The brush's strip follows the close, as a price line does.
    3,
  )
  return function CandlestickChart({ open, high, low, close, ...props }: CandlestickChartProps) {
    // By their text, as these are written inline and new on every render.
    const series = useMemo(
      () =>
        candleSeries({
          open: { key: open?.key ?? 'open', label: open?.label },
          high: { key: high?.key ?? 'high', label: high?.label },
          low: { key: low?.key ?? 'low', label: low?.label },
          close: { key: close?.key ?? 'close', label: close?.label },
        }),
      [
        open?.key,
        open?.label,
        high?.key,
        high?.label,
        low?.key,
        low?.label,
        close?.key,
        close?.label,
      ],
    )
    return <Candles {...props} series={series} />
  }
}
