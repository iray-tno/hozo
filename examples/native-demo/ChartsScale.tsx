// Charts at scale on a device (#2337): the Native counterpart of
// `examples/storybook-demo/scripts/measure-charts-scale.mjs`, whose Chrome
// numbers are in `docs/measurements/charts-scale.md`.
//
// Bar (one series, one rect per value), Line (two series, one path per
// series) and Scatter (one series, one circle per value) at growing sizes,
// the same data as the Chrome script, with Scatter's x the row's index and
// its points named as the other two name their categories, and Heatmap
// (one rect per cell) as a grid 24 columns wide with as many cells. For each:
//
// - first draw: from the render call to the second frame after React
//   committed. On both platforms `requestAnimationFrame` is driven by the
//   UI thread's frame clock, so a UI thread still busy mounting and drawing
//   the SVG delays it, and the time includes that work, not only React's.
// - step: the shared category moved along through `ChartSync`, as a
//   finger or a screen reader's swipe moves the active datum, then the
//   second frame after. Its state sits in `Stepper`, below this screen,
//   so a step re-renders the chart and nothing above it -- what a key
//   press costs in the Chrome script.
// - re-render: this screen re-rendered with the chart's props unchanged in
//   value, as any state change in an app's screen does. Recorded apart,
//   because the chart then rebuilds its model (the model function a chart
//   component passes down is new on each render).
//
// A warm-up case runs first and is not recorded, so the first recorded
// case does not carry Hermes compiling the chart code.
//
// Each result is logged as `[hozo-charts-scale] {json}` and shown on
// screen. On iOS through `console.error`: a Release build passes only
// errors from JavaScript to the system log, where the script reads them.

import { BarChart, ChartSync, HeatmapChart, LineChart, ScatterChart } from '@hozo/charts'
import { Text, View } from '@hozo/core'
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Platform } from 'react-native'

const SIZES = [100, 1_000, 5_000, 20_000]
const KINDS = ['bar', 'line', 'scatter', 'heatmap'] as const
const STEPS = 20
const WIDTH = 360
const HEIGHT = 240

const X_AXIS = { key: 'x' }
const SCATTER_X = { key: 'i' }
const SCATTER_NAME = { key: 'x' }
const BAR_SERIES = [{ key: 'a', label: 'A' }]
const HOURS = Array.from({ length: 24 }, (_, h) => ({ key: `h${h}`, label: `${h}:00` }))
const HEAT_VALUE = { label: 'A' }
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
  rerenderMedian: number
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
    i,
    x: `d${i}`,
    a: 100 + 80 * Math.sin(i / 7),
    b: 60 + 40 * Math.cos(i / 11),
  }))
}

/** A grid 24 columns wide with `n` cells, the values the same wave as the rows'. */
function gridOf(n: number) {
  return Array.from({ length: Math.ceil(n / 24) }, (_, r) => {
    const row: Record<string, unknown> = { x: `r${r}` }
    for (let h = 0; h < 24; h++) row[`h${h}`] = 100 + 80 * Math.sin((r * 24 + h) / 7)
    return row
  })
}

/** The name of the `i`th datum, which `ChartSync` moves to: a cell is named by its row and hour. */
const categoryAt = (kind: Kind, i: number) =>
  kind === 'heatmap' ? `r${Math.floor(i / 24)}, ${i % 24}:00` : `d${i}`

const log = (line: string) => {
  if (Platform.OS === 'ios') console.error(`[hozo-charts-scale] ${line}`)
  else console.info(`[hozo-charts-scale] ${line}`)
}

let committed: (() => void) | undefined
let stepTo: ((category: string | null) => void) | undefined

/** The shared category's state, below the screen so a step re-renders only the chart. */
function Stepper({ children }: { children: ReactNode }) {
  const [category, setCategory] = useState<string | null>(null)
  stepTo = setCategory
  return <ChartSync category={category}>{children}</ChartSync>
}

/** Tells the driver React has committed the chart beside it. */
function Committed() {
  useLayoutEffect(() => {
    committed?.()
  })
  return null
}

export function ChartsScale() {
  const [run, setRun] = useState<{ kind: Kind; n: number } | null>(null)
  const [, setTick] = useState(0)
  const [results, setResults] = useState<Result[]>([])
  const [done, setDone] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // Let the first screen settle before the first case is timed.
      await twoFrames()
      const cases = [
        { kind: 'bar' as Kind, n: 100, warmUp: true },
        ...KINDS.flatMap((kind) => SIZES.map((n) => ({ kind, n, warmUp: false }))),
      ]
      for (const { kind, n, warmUp } of cases) {
        if (cancelled) return
        const mounted = new Promise<void>((resolve) => {
          committed = resolve
        })
        const start = performance.now()
        setRun({ kind, n })
        await mounted
        committed = undefined
        const commit = performance.now() - start
        const firstDraw = (await twoFrames()) - start
        const steps: number[] = []
        for (let i = 1; i <= STEPS; i++) {
          const at = performance.now()
          stepTo?.(categoryAt(kind, Math.floor((i * n) / (STEPS + 1))))
          steps.push((await twoFrames()) - at)
        }
        const rerenders: number[] = []
        for (let i = 0; i < 5; i++) {
          const at = performance.now()
          setTick((tick) => tick + 1)
          rerenders.push((await twoFrames()) - at)
        }
        const result: Result = {
          kind,
          n,
          commit: round(commit),
          firstDraw: round(firstDraw),
          stepMedian: round(median(steps)),
          stepMax: round(Math.max(...steps)),
          rerenderMedian: round(median(rerenders)),
        }
        if (!warmUp) {
          log(JSON.stringify(result))
          setResults((previous) => [...previous, result])
        }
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

  // Built once per case, as the Chrome script builds them once per draw: a
  // new array on every step would make each step rebuild the chart's model,
  // which is not what a reader moving the active datum costs.
  const n = run?.n ?? 0
  const heat = run?.kind === 'heatmap'
  const data = useMemo(() => (heat ? gridOf(n) : dataOf(n)), [heat, n])
  const series = run?.kind === 'line' ? LINE_SERIES : BAR_SERIES
  const common = {
    accessibilityLabel: 'Scale',
    data,
    series,
    width: WIDTH,
    height: HEIGHT,
  }
  return (
    <View style={{ paddingTop: 60, paddingHorizontal: 12, gap: 8 }} testID="charts-scale">
      <Text>
        {done
          ? 'charts-scale: done'
          : `charts-scale: ${run ? `${run.kind} ${run.n}` : 'between cases'}`}
      </Text>
      {results.map((result) => (
        <Text key={`${result.kind}${result.n}`} style={{ fontSize: 12 }}>
          {`${result.kind} ${result.n}: commit ${result.commit} first ${result.firstDraw} step ${result.stepMedian}/${result.stepMax} re-render ${result.rerenderMedian} ms`}
        </Text>
      ))}
      {run ? (
        <Stepper key={`${run.kind}${run.n}`}>
          {run.kind === 'heatmap' ? (
            <HeatmapChart
              accessibilityLabel="Scale"
              data={data}
              x={X_AXIS}
              columns={HOURS}
              value={HEAT_VALUE}
              width={WIDTH}
              height={HEIGHT}
            />
          ) : run.kind === 'scatter' ? (
            <ScatterChart {...common} x={SCATTER_X} name={SCATTER_NAME} />
          ) : run.kind === 'line' ? (
            <LineChart {...common} x={X_AXIS} />
          ) : (
            <BarChart {...common} x={X_AXIS} />
          )}
          <Committed />
        </Stepper>
      ) : null}
    </View>
  )
}
