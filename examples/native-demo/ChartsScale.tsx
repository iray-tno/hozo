// Charts at scale on a device (#2337): the Native counterpart of
// `examples/storybook-demo/scripts/measure-charts-scale.mjs`, whose Chrome
// numbers are in `docs/measurements/charts-scale.md`.
//
// Bar (one series, one rect per value) and Line (two series, one path per
// series) at growing sizes, the same data as the Chrome script. For each:
//
// - first draw: from the render call to the second frame after React
//   committed. On both platforms `requestAnimationFrame` is driven by the
//   UI thread's frame clock, so a UI thread still busy mounting and drawing
//   the SVG delays it, and the time includes that work, not only React's.
// - step: the shared category moved one tenth of the data along through
//   `ChartSync`, as a finger or a screen reader's swipe moves the active
//   datum, then the second frame after.
//
// Each result is logged as `[hozo-charts-scale] {json}` and shown on
// screen. On iOS through `console.error`: a Release build passes only
// errors from JavaScript to the system log, where the script reads them.

import { BarChart, ChartSync, LineChart } from '@hozo/charts'
import { Text, View } from '@hozo/core'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Platform } from 'react-native'

const SIZES = [100, 1_000, 5_000, 20_000]
const KINDS = ['bar', 'line'] as const
const STEPS = 20
const WIDTH = 360
const HEIGHT = 240

const X_AXIS = { key: 'x' }
const BAR_SERIES = [{ key: 'a', label: 'A' }]
const LINE_SERIES = [
  { key: 'a', label: 'A' },
  { key: 'b', label: 'B' },
]

type Kind = (typeof KINDS)[number]
interface Result {
  kind: Kind
  n: number
  commit: number
  firstDraw: number
  stepMedian: number
  stepMax: number
}

const frame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(() => resolve(performance.now())))
const twoFrames = async () => {
  await frame()
  return frame()
}
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const round = (value: number) => Math.round(value * 10) / 10

function dataOf(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    x: `d${i}`,
    a: 100 + 80 * Math.sin(i / 7),
    b: 60 + 40 * Math.cos(i / 11),
  }))
}

const log = (line: string) => {
  if (Platform.OS === 'ios') console.error(`[hozo-charts-scale] ${line}`)
  else console.info(`[hozo-charts-scale] ${line}`)
}

let committed: (() => void) | undefined

/** Tells the driver React has committed the chart beside it. */
function Committed() {
  useLayoutEffect(() => {
    committed?.()
  })
  return null
}

export function ChartsScale() {
  const [run, setRun] = useState<{ kind: Kind; n: number } | null>(null)
  const [category, setCategory] = useState<string | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const [done, setDone] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // Let the first screen settle before the first case is timed.
      await twoFrames()
      for (const kind of KINDS)
        for (const n of SIZES) {
          if (cancelled) return
          const mounted = new Promise<void>((resolve) => {
            committed = resolve
          })
          const start = performance.now()
          setCategory(null)
          setRun({ kind, n })
          await mounted
          committed = undefined
          const commit = performance.now() - start
          const firstDraw = (await twoFrames()) - start
          const steps: number[] = []
          for (let i = 1; i <= STEPS; i++) {
            const at = performance.now()
            setCategory(`d${Math.floor((i * n) / (STEPS + 1))}`)
            steps.push((await twoFrames()) - at)
          }
          const result: Result = {
            kind,
            n,
            commit: round(commit),
            firstDraw: round(firstDraw),
            stepMedian: round(median(steps)),
            stepMax: round(Math.max(...steps)),
          }
          log(JSON.stringify(result))
          setResults((previous) => [...previous, result])
          setRun(null)
          await twoFrames()
        }
      log('done')
      setDone(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const Chart = run?.kind === 'line' ? LineChart : BarChart
  // Built once per case, as the Chrome script builds them once per draw: a
  // new array on every step would make each step rebuild the chart's model,
  // which is not what a reader moving the active datum costs.
  const n = run?.n ?? 0
  const data = useMemo(() => dataOf(n), [n])
  const series = run?.kind === 'line' ? LINE_SERIES : BAR_SERIES
  return (
    <View style={{ paddingTop: 60, paddingHorizontal: 12, gap: 8 }} testID="charts-scale">
      <Text>
        {done
          ? 'charts-scale: done'
          : `charts-scale: ${run ? `${run.kind} ${run.n}` : 'between cases'}`}
      </Text>
      {results.map((result) => (
        <Text key={`${result.kind}${result.n}`} style={{ fontSize: 12 }}>
          {`${result.kind} ${result.n}: commit ${result.commit} first ${result.firstDraw} step ${result.stepMedian}/${result.stepMax} ms`}
        </Text>
      ))}
      {run ? (
        <ChartSync category={category}>
          <Chart
            key={`${run.kind}${run.n}`}
            accessibilityLabel="Scale"
            data={data}
            x={X_AXIS}
            series={series}
            width={WIDTH}
            height={HEIGHT}
          />
          <Committed />
        </ChartSync>
      ) : null}
    </View>
  )
}
