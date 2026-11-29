// The public charts (RFC 015 §3): a model from the data, laid out at the
// box's width, drawn by the SVG renderer, with the table of the same data
// for a screen reader.
//
// The box is the one platform-specific piece (a measured `<div>` on Web, a
// `View` with `onLayout` on Native), so each entry point passes its own in
// rather than this module importing one: an explicit `.tsx` import would
// pick the Web half on Native too.

import { type ComponentType, memo, type ReactNode, useId, useMemo, useRef, useState } from 'react'
import { datumSentence, nextDatum } from './active.ts'
import { type BrushModel, type BrushRange, brushModel, clampRange, rangeNote } from './brush.ts'
import { BrushSvg } from './brush-svg.tsx'
import { ChartSvg, type ChartSvgProps } from './chart-svg.tsx'
import { ChartTable } from './chart-table.tsx'
import { type FunnelValue, funnelChartModel, funnelSeries } from './funnel.ts'
import {
  gridStep,
  type HeatmapColumn,
  type HeatmapValue,
  heatmapChartModel,
  heatmapSeries,
} from './heatmap.ts'
import {
  type AreaChartInput,
  areaChartModel,
  type BarChartInput,
  barChartModel,
  type ChartInput,
  type ChartModel,
  type ChartYAxis,
  type ComposedSeries,
  type Curve,
  categoriesOf,
  composedChartModel,
  defaultFormat,
  lineChartModel,
  rowValue,
} from './model.ts'
import { useAnimatedModel } from './motion.ts'
import { seriesColor } from './palette.ts'
import { type PieValue, pieChartModel, shareFormat } from './pie.ts'
import { radarChartModel } from './radar.ts'
import { radialBarChartModel } from './radial-bar.ts'
import { type SankeyValue, sankeyChartModel, sankeySeries } from './sankey.ts'
import { type ScatterName, type ScatterXAxis, scatterChartModel } from './scatter.ts'
import { chartSummary, includesTable } from './summary.ts'
import { useActiveDatum } from './sync.tsx'
import {
  type ChartTheme,
  type ColorScheme,
  type ResolvedChartTheme,
  useChartTheme,
} from './theme.tsx'
import { type TreemapValue, treemapChartModel, treemapSeries, treeStep } from './treemap.ts'

type Common = Omit<ChartInput, 'width'> & {
  /**
   * Names the chart for a screen reader, which reads it as the name of the
   * table of its data. Required: an unnamed chart is a picture of nothing.
   */
  accessibilityLabel: string
  /** A fixed width; otherwise the chart fills its container. */
  width?: number
  /** Axis text and lines; inherits the surrounding text colour on Web when absent. */
  textColor?: string
  /** Palette, bar shape, line weight and frame, over any `ChartThemeProvider` above. */
  theme?: ChartTheme
  /** Show the table of the data under the chart, not only to a screen reader. */
  showTable?: boolean
  /**
   * Move the marks to new data rather than jump; true by default. Never
   * when the reader asks for reduced motion, whatever this says.
   */
  animate?: boolean
}

export interface BrushOptions {
  /** The rows shown, controlled; pair it with `onRangeChange`. */
  range?: BrushRange
  /** The rows shown at first when `range` is not given; all of them by default. */
  defaultRange?: BrushRange
  onRangeChange?: (range: BrushRange) => void
  /** The strip's height; 40 by default. */
  height?: number
}

type Brushable = {
  /**
   * A strip under the chart that picks which run of rows it shows, each end
   * a slider. `true` starts with every row; the summary and the table say
   * which are shown.
   */
  brush?: boolean | BrushOptions
}

export type BarChartProps = Common & Brushable & Pick<BarChartInput, 'stacked' | 'horizontal'>

export type LineChartProps = Common &
  Brushable & {
    /** Draw a dot at each value. */
    points?: boolean
    /** Straight between values (the default), or a monotone curve through them. */
    curve?: Curve
    /** Each series' name right of the plot, level with where its line ends. */
    endLabels?: boolean
  }

export type AreaChartProps = LineChartProps & Pick<AreaChartInput, 'stacked'>

export type RadarChartProps = Omit<Common, 'margin' | 'references'> & {
  /** Draw a dot at each value. */
  points?: boolean
}

export type RadialBarChartProps = Omit<Common, 'margin' | 'references'>

export type ScatterChartProps = Omit<Common, 'x'> & {
  /** The numeric field along x; the rows are read in its order. */
  x: ScatterXAxis
  /** The field that names each point; otherwise a point is named by its x value. */
  name?: ScatterName
}

export type ComposedChartProps = Omit<Common, 'series'> &
  Brushable & {
    /**
     * Each series as bars (the default) or, with `type: 'line'`, a line;
     * `axis: 'right'` reads it against `y2`.
     */
    series: readonly ComposedSeries[]
    /** The right value axis: its label, format and domain, for series in other units. */
    y2?: ChartYAxis
    /** Draw a dot at each value of the line series. */
    points?: boolean
    /** How the line series run between values. */
    curve?: Curve
    /** Each line series' name right of the plot, level with where it ends. */
    endLabels?: boolean
  }

export type PieChartProps = Omit<Common, 'series' | 'y' | 'margin' | 'references' | 'legend'> & {
  /** The field each slice's size comes from, and what to call it when read. */
  value: PieValue
  /** Slice colours by row; the default palette fills the rest. */
  colors?: readonly string[]
  /** The hole as a fraction of the radius; 0 by default, `DonutChart` 0.6. */
  innerRadius?: number
}

export type FunnelChartProps = Omit<Common, 'series' | 'y' | 'margin' | 'references' | 'legend'> & {
  /** The field each stage's count comes from, and what to call it when read. */
  value: FunnelValue
}

export type TreemapChartProps = Omit<
  Common,
  'series' | 'y' | 'margin' | 'references' | 'legend'
> & {
  /** The field each leaf's size comes from, and what to call it when read. */
  value: TreemapValue
  /** The field holding a row's children; `'children'` by default. */
  childrenKey?: string
  /** What the whole is called, as the top level's group; `'All'` by default. */
  rootLabel?: string
  /** Colours by top-level group; the default palette fills the rest. */
  colors?: readonly string[]
}

export type HeatmapChartProps = Omit<
  Common,
  'series' | 'y' | 'margin' | 'references' | 'legend'
> & {
  /** The grid's columns, left to right: the field each row holds it in, and its name. */
  columns: readonly HeatmapColumn[]
  /** What a cell's number is, how it reads, and the scale's ends. */
  value: HeatmapValue
}

export type SankeyChartProps = Omit<
  Common,
  'x' | 'series' | 'y' | 'margin' | 'references' | 'legend'
> & {
  /** The field naming the node a flow leaves; `'source'` by default. */
  source?: string
  /** The field naming the node a flow enters; `'target'` by default. */
  target?: string
  /** The field each flow's size comes from, and what to call it when read. */
  value: SankeyValue
  /**
   * The nodes, in the order each column stacks them top to bottom;
   * otherwise in the order the flows first name them.
   */
  nodes?: readonly string[]
}

/** What the box wires to the platform's focus, keys, pointer and touch. */
export interface ChartInteraction {
  /** The chart's name, on its one focusable element. */
  label: string
  /** The active datum's sentence, or undefined with none active. */
  announcement?: string
  /** A pointer or finger at (`x`, `y`) in a drawing `width` wide. */
  onPointer(x: number, y: number, width: number): void
  onLeave(): void
  /** A key (or a Native adjust action as one); true when it was used. */
  onKey(key: string): boolean
  /**
   * The data has levels, which Enter and Escape move between: Native then
   * offers activate and escape actions for them.
   */
  levels?: boolean
}

export interface ChartBoxComponentProps {
  width?: number
  height: number
  children: (width: number) => ReactNode
  /** The table of the data, or `null` when there are too many rows to list. */
  table: ReactNode
  /** The chart in one paragraph: its range and each series' extremes. */
  summary: string
  showTable?: boolean
  interaction: ChartInteraction
}

/** What the brush's box wires to the platform's focus, keys, pointer and touch. */
export interface BrushBoxComponentProps {
  width?: number
  height: number
  /** The chart's name, which the group of the two ends is named after. */
  label: string
  count: number
  range: BrushRange
  /** A row's name, read as an end's value. */
  valueText: (index: number) => string
  /** The strip laid out at a width, for finding the row under a press. */
  model: (width: number) => BrushModel
  children: (width: number) => ReactNode
  onRange: (range: BrushRange) => void
}

/** What a brushed chart is showing: a note for the summary and the run's ends for the table's name. */
interface Shown {
  /** The whole data, so the marks jump to a new range rather than slide between rows. */
  version: unknown
  note: string
}

/** `model`, remembering its last answer: the box asks at one width until it resizes. */
function lastWidth(model: (width: number) => ChartModel): (width: number) => ChartModel {
  let width: number | undefined
  let last: ChartModel | undefined
  return (next) => {
    if (last === undefined || width !== next) {
      width = next
      last = model(next)
    }
    return last
  }
}

/**
 * The props without `brush`, which the brush reads and the chart does not:
 * an options object written inline is new on every render, and would
 * otherwise rebuild the chart with it.
 */
function withoutBrush<P extends Brushable>(props: P): Omit<P, 'brush'> {
  const { brush: _brush, ...rest } = props
  return rest
}

/** Light when the platform gives no way to ask, as in a test. */
const noScheme = (): ColorScheme => 'light'
/** Still when the platform gives no way to ask. */
const noMotion = () => true

/**
 * The drawing, moving to a new model when `version` changes. It is the
 * data, so a resize or a new theme redraws at once and only new data moves.
 */
const MovingSvg = memo(function MovingSvg({
  version,
  enabled,
  model,
  ...props
}: ChartSvgProps & { version: unknown; enabled: boolean }) {
  return <ChartSvg {...props} model={useAnimatedModel(model, version, enabled)} />
})

/** Whether two props objects hold the same values, each compared by identity. */
export function sameProps(a: object, b: object): boolean {
  if (a === b) return true
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  return keys.every((key) => Object.hasOwn(right, key) && Object.is(left[key], right[key]))
}

/**
 * `value`, or the one given last time when it holds the same values. A
 * screen that re-renders passes its chart a new props object with the same
 * data, series and axes in it; kept, it leaves the model, the table and the
 * marks as they were rather than rebuilding them (docs/measurements/charts-scale.md).
 */
function useSameProps<T extends object>(value: T): T {
  const kept = useRef(value)
  if (!sameProps(kept.current, value)) kept.current = value
  return kept.current
}

/** What a chart component makes of its props: the shared props, and its model. */
interface Built {
  props: Common
  model: (width: number, theme: ResolvedChartTheme) => ChartModel
  points?: boolean
  colors?: readonly string[]
}

export function createCharts(
  ChartBox: ComponentType<ChartBoxComponentProps>,
  useSystemScheme: () => ColorScheme = noScheme,
  useReducedMotion: () => boolean = noMotion,
  BrushBox?: ComponentType<BrushBoxComponentProps>,
) {
  /**
   * One chart: `build` turns its props into the shared props and the model.
   * Each `build` is made once, here, so it keeps its identity, and it runs
   * again only when a prop changes value: the model it returns is what the
   * layout, the table and the marks are kept against.
   */
  function Chart<P extends object>({
    input,
    build,
    shown,
  }: {
    input: P
    build: (input: P) => Built
    shown?: Shown
  }) {
    const same = useSameProps(input)
    const { props, model, points, colors } = useMemo(() => build(same), [build, same])
    const { accessibilityLabel, width, textColor, showTable, height, fontSize, x, y } = props
    // The table does not depend on the width, so it is built once from a
    // model at any width rather than waiting for the box to be measured: a
    // screen reader and server rendering both get it on the first pass.
    // Moving the active datum re-renders this component and nothing above
    // it, and a screen re-rendering around it passes props of the same
    // values, so `model` keeps its identity across both and the layout, the
    // table and the marks are reused rather than rebuilt.
    const theme = useChartTheme(props.theme, useSystemScheme)
    const reduced = useReducedMotion()
    const moves = (props.animate ?? true) && !reduced
    // Each series with its colour from the theme's palette, so the table,
    // the tooltip and the marks agree on it.
    const series = useMemo(
      () =>
        props.series.map((entry, index) => ({
          ...entry,
          color: seriesColor(index, entry.color, theme.palette),
        })),
      [props.series, theme.palette],
    )
    const drawn = useMemo(() => lastWidth((next) => model(next, theme)), [model, theme])
    const data = useMemo(
      () => (width === undefined ? model(1, theme) : drawn(width)),
      [model, drawn, width, theme],
    )
    const count = data.categories.length
    // Shared with the other charts in a `ChartSync`, where only the chart the
    // reader moved in announces.
    const id = useId()
    const [active, setActive, speaks] = useActiveDatum(data.categories, id)
    const interaction = {
      label: accessibilityLabel,
      announcement:
        active === undefined || !speaks
          ? undefined
          : datumSentence(data, series, active, y?.format),
      // A position is answered by the model at the drawn width; everything
      // else by the width-independent one the table uses.
      onPointer: (px: number, py: number, drawnWidth: number) => {
        const datum = drawn(drawnWidth).datumAt(px, py)
        if (datum >= 0) setActive(datum)
      },
      onLeave: () => setActive(undefined),
      levels: data.tree !== undefined,
      onKey: (key: string) => {
        const next = data.tree
          ? treeStep(data.tree, key, active)
          : data.grid
            ? gridStep(key, active, data.grid.rows.length, data.grid.columns.length)
            : nextDatum(key, active, count, data.horizontal)
        if (next === undefined) return false
        setActive(next)
        return true
      },
    }
    const withTable = includesTable(count, showTable ?? false)
    const summary = useMemo(() => {
      const text = chartSummary(data, series, y?.format, !withTable)
      return shown?.note ? `${shown.note} ${text}` : text
    }, [data, series, y?.format, withTable, shown?.note])
    // A brushed table is named with the run it lists, so it is not taken for the whole.
    const first = data.categories[0]
    const tableLabel =
      shown?.note && first !== undefined
        ? `${accessibilityLabel}, ${first} to ${data.categories[count - 1]}`
        : accessibilityLabel
    const table = useMemo(
      () =>
        withTable ? (
          <ChartTable
            model={data}
            series={series}
            accessibilityLabel={tableLabel}
            categoryLabel={x.label}
            format={y?.format}
          />
        ) : null,
      [withTable, data, series, tableLabel, x.label, y?.format],
    )
    return (
      <ChartBox
        width={width}
        height={height}
        table={table}
        summary={summary}
        showTable={showTable}
        interaction={interaction}
      >
        {(drawnWidth) => (
          <MovingSvg
            version={shown?.version ?? props.data}
            enabled={moves}
            model={drawn(drawnWidth)}
            active={active}
            format={y?.format}
            series={series}
            points={points}
            fontSize={fontSize}
            textColor={textColor}
            colors={colors}
            look={theme}
          />
        )}
      </ChartBox>
    )
  }

  /**
   * The chart over the rows the brush picks, and the brush under it. The
   * range is the brush's own state unless `range` controls it; the strip
   * draws the whole of the first series, so the reader sees where to look.
   */
  function BrushedChart<P extends Common & Brushable>({
    props,
    draw,
  }: {
    props: P
    draw: (props: P, shown?: Shown) => ReactNode
  }) {
    const options = props.brush === true || !props.brush ? {} : props.brush
    const count = props.data.length
    const [own, setOwn] = useState(() => clampRange(options.defaultRange, count))
    const range = clampRange(options.range ?? own, count)
    const theme = useChartTheme(props.theme, useSystemScheme)
    const first = props.series[0]
    const values = useMemo(
      () => props.data.map((row) => (first ? rowValue(row, first.key) : undefined)),
      [props.data, first],
    )
    const categories = useMemo(() => categoriesOf({ ...props, width: 0 }), [props])
    const data = useMemo(
      () => props.data.slice(range.start, range.end + 1),
      [props.data, range.start, range.end],
    )
    const height = options.height ?? 40
    const strip = (width: number) => brushModel(values, range, width, height)
    return (
      <>
        {draw({ ...props, data }, { version: props.data, note: rangeNote(range, count) })}
        {BrushBox && count > 1 ? (
          <BrushBox
            width={props.width}
            height={height}
            label={props.accessibilityLabel}
            count={count}
            range={range}
            valueText={(index) => categories[index] ?? ''}
            model={strip}
            onRange={(next) => {
              if (next.start === range.start && next.end === range.end) return
              if (options.range === undefined) setOwn(next)
              options.onRangeChange?.(next)
            }}
          >
            {(width) => (
              <BrushSvg
                model={strip(width)}
                color={seriesColor(0, first?.color, theme.palette)}
                ink={props.textColor ?? 'currentColor'}
              />
            )}
          </BrushBox>
        ) : null}
      </>
    )
  }

  /** `build` as a chart that takes `brush`: drawn as it is without one. */
  function brushable<P extends Common & Brushable>(build: (props: Omit<P, 'brush'>) => Built) {
    const draw = (props: P, shown?: Shown) => (
      <Chart input={withoutBrush(props)} build={build} shown={shown} />
    )
    return (props: P) => (props.brush ? <BrushedChart props={props} draw={draw} /> : draw(props))
  }

  const BarChart = brushable<BarChartProps>(({ stacked, horizontal, ...props }) => ({
    props,
    model: (width, theme) =>
      barChartModel({ ...props, stacked, horizontal, width, bar: theme.bar }),
  }))

  const LineChart = brushable<LineChartProps>(({ points, ...props }) => ({
    props,
    points,
    model: (width) => lineChartModel({ ...props, width }),
  }))

  const AreaChart = brushable<AreaChartProps>(({ points, stacked, ...props }) => ({
    props,
    points,
    model: (width) => areaChartModel({ ...props, stacked, width }),
  }))

  // A right-axis series is read in the right axis' format, in the table,
  // the tooltip, the sentence and the summary, unless it names its own.
  const ComposedChart = brushable<ComposedChartProps>(({ points, ...props }) => ({
    props: {
      ...props,
      // Not in the left axis' format, which may be another unit altogether.
      series: props.series.map((entry) =>
        entry.axis === 'right'
          ? { ...entry, format: entry.format ?? props.y2?.format ?? defaultFormat }
          : entry,
      ),
    },
    points,
    model: (width, theme) => composedChartModel({ ...props, width, bar: theme.bar }),
  }))

  // A radar reads as a line chart does, one row per spoke, clockwise from
  // twelve o'clock, so the arrow keys go round it in the table's order.
  const radar = ({ points, ...props }: RadarChartProps): Built => ({
    props,
    points,
    model: (width) => radarChartModel({ ...props, width }),
  })
  function RadarChart(props: RadarChartProps) {
    return <Chart input={props} build={radar} />
  }

  // Radial bars read as bars do: a row per ring, outermost first, with
  // every series on it, Down and Up stepping inward and out.
  const radialBar = (props: RadialBarChartProps): Built => ({
    props,
    model: (width, theme) => radialBarChartModel({ ...props, width, bar: theme.bar }),
  })
  function RadialBarChart(props: RadialBarChartProps) {
    return <Chart input={props} build={radialBar} />
  }

  // The table's first column is the point's name, or its x value when
  // there is none; the model adds an x column after a name.
  const scatter = ({ x, name, ...props }: ScatterChartProps): Built => ({
    props: {
      ...props,
      x: { key: name?.key ?? x.key, label: name ? (name.label ?? 'Name') : x.label },
    },
    points: true,
    model: (width) => scatterChartModel({ ...props, x, name, width }),
  })
  function ScatterChart(props: ScatterChartProps) {
    return <Chart input={props} build={scatter} />
  }

  // A pie is one series whose values are also read as shares of the
  // whole, so the table, the summary and the sentence say "$120 (40%)".
  const pie = ({ value, colors, innerRadius, ...props }: PieChartProps): Built => ({
    props: {
      ...props,
      series: [{ key: value.key, label: value.label }],
      y: { format: shareFormat(props.data, value.key, value.format) },
    },
    colors,
    model: (width) => pieChartModel({ ...props, value, innerRadius, width }),
  })
  function PieChart(props: PieChartProps) {
    return <Chart input={props} build={pie} />
  }

  function DonutChart({ innerRadius = 0.6, ...props }: PieChartProps) {
    return <PieChart {...props} innerRadius={innerRadius} />
  }

  // A funnel is the stage counts and, as a second series in the same table,
  // what each stage kept of the one before, each read in its own format.
  const funnel = ({ value, ...props }: FunnelChartProps): Built => ({
    props: { ...props, series: funnelSeries(value) },
    model: (width) => funnelChartModel({ ...props, value, width }),
  })
  function FunnelChart(props: FunnelChartProps) {
    return <Chart input={props} build={funnel} />
  }

  // A treemap is its nodes' values and, as a second series in the same
  // table, each one's share of its group, as a funnel reads its stages.
  const treemap = ({
    value,
    colors,
    childrenKey,
    rootLabel,
    ...props
  }: TreemapChartProps): Built => ({
    props: { ...props, series: treemapSeries(value) },
    colors,
    model: (width, theme) =>
      treemapChartModel({ ...props, value, childrenKey, rootLabel, width }, (tone) =>
        seriesColor(tone, colors?.[tone], theme.palette),
      ),
  })
  function TreemapChart(props: TreemapChartProps) {
    return <Chart input={props} build={treemap} />
  }

  // A heatmap is read a cell at a time, "Tue, 14:00. Visits: 42.", and its
  // table is the grid: a row per row, a column per column.
  const heatmap = ({ columns, value, ...props }: HeatmapChartProps): Built => ({
    props: { ...props, series: heatmapSeries(value), y: { format: value.format } },
    model: (width) => heatmapChartModel({ ...props, columns, value, width }),
  })
  function HeatmapChart(props: HeatmapChartProps) {
    return <Chart input={props} build={heatmap} />
  }

  // A Sankey is read a flow at a time, in the table's order: each row
  // names where it leaves and where it enters, its value, and its share of
  // what leaves its source.
  const sankey = ({ value, source, target, nodes, ...props }: SankeyChartProps): Built => ({
    props: {
      ...props,
      x: { key: source ?? 'source', label: 'From' },
      series: sankeySeries(value),
    },
    model: (width) => sankeyChartModel({ ...props, value, source, target, nodes, width }),
  })
  function SankeyChart(props: SankeyChartProps) {
    return <Chart input={props} build={sankey} />
  }

  return {
    BarChart,
    LineChart,
    AreaChart,
    ComposedChart,
    ScatterChart,
    PieChart,
    DonutChart,
    FunnelChart,
    TreemapChart,
    SankeyChart,
    HeatmapChart,
    RadarChart,
    RadialBarChart,
  }
}
