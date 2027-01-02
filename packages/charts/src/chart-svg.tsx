// The SVG renderer: a chart model drawn with @hozo/svg, which is browser
// SVG on Web and react-native-svg on Native (RFC 015 §6). It only draws
// what the model already decided; nothing here computes a position. It
// carries no name: the box hides it from a screen reader, which reads the
// table of the data instead.

import { Circle, Defs, G, Line, Path, Pattern, Rect, Svg, SvgText } from '@hozo/svg'
import { memo, type ReactNode, useId } from 'react'
import { datumRows, datumTitle, tooltipBox } from './active.ts'
import {
  barPath,
  type ChartModel,
  type ChartSeries,
  EDGE_PAD,
  type PlacedReference,
} from './model.ts'
import { namesOf } from './names.ts'
import { seriesColor } from './palette.ts'
import {
  arcPath,
  CANDLE_STROKE,
  candlePath,
  FLOW_OPACITY,
  flowPath,
  isRising,
  labelInk,
  sweepPath,
} from './shape.ts'
import { dashOf, TEXTURE_OPACITY, TEXTURE_SIZE, TEXTURES, textureOf } from './texture.ts'
import { DEFAULT_THEME, type ResolvedChartTheme } from './theme.tsx'
import { thinBars, thinCandles, thinTiles } from './thin.ts'

/**
 * From this many marks, a scatter's dots and a heatmap's cells are drawn as
 * one path per fill rather than one element each. Each element is a native
 * view on React Native, and at 20,000 of them a chart took 1.4-2.5 s to
 * first draw on the devices; gathered, 0.17-0.37 s on the iOS simulator
 * (docs/measurements/charts-scale.md). Below it each mark keeps its own
 * element, which is what a small chart's DOM is read and tested by.
 *
 * Bars are not gathered. Every bar spans the plot's height, so one path of
 * thousands of them crosses each scanline thousands of times, and the
 * Android emulator's CPU rasterizer then took 0.5-6 s to draw each frame
 * (against 50-280 ms as separate rects). Thousands of bars are thinner
 * than a point anyway; they want thinning to the drawing's width instead.
 */
export const BATCH_FROM = 1000
/** A batched cell's strength, in this many steps: a step is under 3% of opacity. */
const BATCH_LEVELS = 32

const r2 = (value: number) => Math.round(value * 100) / 100

/** A rectangle as path data, its corners rounded by `radius` where it fits. */
function rectPath(x: number, y: number, width: number, height: number, radius = 0): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  // Under a point a corner's arc cannot be seen, and costs four arcs to draw.
  if (r < 1) return `M${r2(x)},${r2(y)}h${r2(width)}v${r2(height)}h${r2(-width)}Z`
  const w = r2(width - 2 * r)
  const h = r2(height - 2 * r)
  const a = (dx: number, dy: number) => `a${r2(r)},${r2(r)} 0 0 1 ${r2(dx)},${r2(dy)}`
  return `M${r2(x + r)},${r2(y)}h${w}${a(r, r)}v${h}${a(-r, r)}h${-w}${a(-r, -r)}v${-h}${a(r, -r)}Z`
}

/** A dot as path data: two half circles. */
function dotPath(cx: number, cy: number, r: number): string {
  return `M${r2(cx - r)},${r2(cy)}a${r},${r} 0 1 0 ${r2(2 * r)},0a${r},${r} 0 1 0 ${r2(-2 * r)},0Z`
}

interface Batch {
  d: string[]
  fill: string
  opacity?: number
}

/**
 * The marks of a large chart, the dots and cells gathered into a path per
 * fill: cells to go under the rest, dots over it, as each series' dots come
 * after its line.
 */
function batchMarks(
  marks: readonly ChartModel['marks'][number][],
  series: readonly ChartSeries[],
  colors: readonly (string | undefined)[] | undefined,
  look: ResolvedChartTheme,
  points: boolean,
): { under: ReactNode[]; rest: ChartModel['marks']; over: ReactNode[] } {
  const under = new Map<string, Batch>()
  const over = new Map<string, Batch>()
  const rest: ChartModel['marks'] = []
  const add = (
    into: Map<string, Batch>,
    key: string,
    fill: string,
    d: string,
    opacity?: number,
  ) => {
    const batch = into.get(key)
    if (batch) batch.d.push(d)
    else into.set(key, { d: [d], fill, opacity })
  }
  for (const mark of marks) {
    const solid = markColor(mark, series, colors, look.palette)
    if (mark.kind === 'tile') {
      const level = Math.round(mark.level * BATCH_LEVELS) / BATCH_LEVELS
      add(
        under,
        `h${mark.series}-${level}`,
        solid,
        rectPath(mark.x, mark.y, mark.width, mark.height, 2),
        tileOpacity(level),
      )
    } else if (mark.kind === 'point') {
      if (points)
        add(over, `p${mark.series}`, solid, dotPath(mark.cx, mark.cy, look.line.pointRadius))
    } else rest.push(mark)
  }
  const draw = (batches: Map<string, Batch>) =>
    [...batches].map(([key, batch]) => (
      <Path key={key} d={batch.d.join('')} fill={batch.fill} fillOpacity={batch.opacity} />
    ))
  return { under: draw(under), rest, over: draw(over) }
}

/**
 * Fills that are a colour, or with the theme's `texture` on, a pattern
 * over it. Each pattern is defined once, under ids starting `prefix`, by
 * `defs()` once everything that uses one has asked for it.
 */
function texturer(prefix: string, on: boolean) {
  const used = new Map<string, { id: string; color: string; index: number }>()
  return {
    fill(index: number, color: string): string {
      if (!on || !textureOf(index)) return color
      const key = `${index % TEXTURES.length}|${color}`
      let entry = used.get(key)
      if (!entry) {
        entry = { id: `${prefix}${used.size}`, color, index }
        used.set(key, entry)
      }
      return `url(#${entry.id})`
    },
    defs(): ReactNode {
      if (used.size === 0) return null
      return (
        <Defs>
          {[...used.values()].map(({ id, color, index }) => {
            const texture = textureOf(index)
            const ink = labelInk(color)
            return (
              <Pattern
                key={id}
                id={id}
                width={TEXTURE_SIZE}
                height={TEXTURE_SIZE}
                patternUnits="userSpaceOnUse"
              >
                <Rect width={TEXTURE_SIZE} height={TEXTURE_SIZE} fill={color} />
                {texture?.mode === 'fill' ? (
                  <Path d={texture.d} fill={ink} fillOpacity={TEXTURE_OPACITY} />
                ) : (
                  <Path
                    d={texture?.d}
                    fill="none"
                    stroke={ink}
                    strokeOpacity={TEXTURE_OPACITY}
                    strokeWidth={1.25}
                  />
                )}
              </Pattern>
            )
          })}
        </Defs>
      )
    },
  }
}

/** Which texture a filled mark takes: its slice's or group's, else its series'. */
function textureIndex(mark: ChartModel['marks'][number]): number {
  if (mark.kind === 'arc' || mark.kind === 'cell') return mark.tone
  if (mark.kind === 'bar' || mark.kind === 'area' || mark.kind === 'sweep') return mark.series
  // A funnel's stages and a Sankey's flows are one series, plain.
  return 0
}

// The frame recedes so the data is the loudest thing on the chart. Gridlines
// and the baseline are a fraction of the surrounding text colour rather than
// a colour of their own, so one value works on a light page and a dark one,
// on Web and on Native; the theme sets how far.
/**
 * Value tick labels, quieter than category names but still text: 0.8 of
 * slate-700 or slate-600 text keeps 4.5:1 on white; 0.7 of slate-700 fell to 4.2.
 */
const MUTED = 0.8

/**
 * How opaque a heatmap cell is at a level along its scale: the palette's
 * first colour over the surface, so the weakest still shows as a cell and
 * the ramp runs light to dark on a light page and dark to light on a dark
 * one without a second set of colours.
 */
export function tileOpacity(level: number): number {
  return Math.round((0.12 + 0.88 * level) * 1000) / 1000
}

export interface ChartSvgProps {
  model: ChartModel
  series: readonly ChartSeries[]
  /** Whether a Line chart draws a dot at each value. */
  points?: boolean
  fontSize?: number
  /** Axis text and lines; inherits the surrounding text colour when absent. */
  textColor?: string
  /** The datum the keyboard, pointer or touch is on; its tooltip is drawn. */
  active?: number
  format?: (value: number) => string
  /** A pie's slice colours, by datum, or a candle's rising and falling; the default palette fills the rest. */
  colors?: readonly (string | undefined)[]
  /** Palette, bar shape, line weight and frame; the defaults when absent. */
  look?: ResolvedChartTheme
}

export function ChartSvg({
  model,
  series,
  points = false,
  fontSize = 12,
  textColor,
  active,
  format,
  colors,
  look = DEFAULT_THEME,
}: ChartSvgProps) {
  const ink = textColor ?? 'currentColor'
  const id = `t${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <Svg
      width={model.width}
      height={model.height}
      viewBox={`0 0 ${model.width} ${model.height}`}
      {...(textColor ? { color: textColor } : {})}
    >
      <Drawing
        model={model}
        series={series}
        points={points}
        fontSize={fontSize}
        ink={ink}
        colors={colors}
        look={look}
        id={id}
      />
      {active !== undefined && active >= 0 && active < namesOf(model).length ? (
        <Tooltip
          model={model}
          series={series}
          datum={active}
          fontSize={fontSize}
          ink={ink}
          format={format}
          points={points}
          colors={colors}
          look={look}
          id={`${id}t`}
        />
      ) : null}
    </Svg>
  )
}

/**
 * The axes and the marks: everything but the tooltip. Memoised, because the
 * active datum changes on every key press and pointer move while this does
 * not, and re-reconciling one element per mark on each step is what made a
 * step cost grow with the data (docs/measurements/charts-scale.md).
 */
const Drawing = memo(function Drawing({
  model,
  series,
  points,
  fontSize,
  ink,
  colors,
  look,
  id,
}: {
  model: ChartModel
  series: readonly ChartSeries[]
  points: boolean
  fontSize: number
  ink: string
  look: ResolvedChartTheme
  colors?: readonly (string | undefined)[]
  /** Starts the ids of this drawing's textures. */
  id: string
}) {
  const { plot, radial, horizontal } = model
  const paint = texturer(`${id}m`, look.texture)
  // A key's block, a little larger when textured so a whole tile shows.
  const block = fontSize * (look.texture ? 1 : 0.75)
  const bottom = plot.y + plot.height
  // Gridlines run across the value axis: horizontal for upright charts,
  // vertical when the bars lie down. The category axis has none.
  // Bars thinner than a point are drawn a column of points at a time.
  // A line's points are drawn only with `points` on, and there is one per value.
  const visible = points ? model.marks : model.marks.filter((mark) => mark.kind !== 'point')
  const marks = thinCandles(thinTiles(thinBars(visible, horizontal)))
  const batched =
    marks.length >= BATCH_FROM ? batchMarks(marks, series, colors, look, points) : undefined
  const body = (
    <>
      <G>
        {model.yTicks.map((tick) => (
          <G key={`y${tick.label}`}>
            {horizontal ? null : (
              <Line
                x1={plot.x}
                x2={plot.x + plot.width}
                y1={tick.position}
                y2={tick.position}
                stroke={ink}
                strokeOpacity={look.frame.grid}
              />
            )}
            <SvgText
              x={plot.x - fontSize / 2}
              y={tick.position}
              dy={fontSize * 0.35}
              fill={ink}
              fillOpacity={horizontal ? 1 : MUTED}
              fontSize={fontSize}
              textAnchor="end"
            >
              {tick.label}
            </SvgText>
          </G>
        ))}
        {/* The right axis has no gridlines of its own: its ticks are level with the left's. */}
        {model.rightAxis?.ticks.map((tick) => (
          <SvgText
            key={`r${tick.label}`}
            x={plot.x + plot.width + fontSize / 2}
            y={tick.position}
            dy={fontSize * 0.35}
            fill={ink}
            fillOpacity={MUTED}
            fontSize={fontSize}
          >
            {tick.label}
          </SvgText>
        ))}
        {model.xTicks.map((tick) => (
          <G key={`x${tick.position}`}>
            {horizontal ? (
              <Line
                x1={tick.position}
                x2={tick.position}
                y1={plot.y}
                y2={bottom}
                stroke={ink}
                strokeOpacity={look.frame.grid}
              />
            ) : null}
            <SvgText
              x={
                tick.anchor === 'end'
                  ? model.width - EDGE_PAD
                  : tick.anchor === 'start'
                    ? EDGE_PAD
                    : tick.position
              }
              y={bottom + fontSize * 1.25}
              fill={ink}
              fillOpacity={horizontal || model.xColumn ? MUTED : 1}
              fontSize={fontSize}
              textAnchor={tick.anchor ?? 'middle'}
            >
              {tick.label}
            </SvgText>
          </G>
        ))}
        {radial ||
        model.funnel ||
        model.grid ||
        model.tree ||
        model.sankey ||
        model.radar ||
        model.radialBar ? null : horizontal ? (
          <Line
            x1={plot.x}
            x2={plot.x}
            y1={plot.y}
            y2={bottom}
            stroke={ink}
            strokeOpacity={look.frame.axis}
          />
        ) : (
          <Line
            x1={plot.x}
            x2={plot.x + plot.width}
            y1={bottom}
            y2={bottom}
            stroke={ink}
            strokeOpacity={look.frame.axis}
          />
        )}
      </G>
      {model.radialBar ? (
        <G>
          {/* Each ring's full sweep as a track, so a bar's length reads against it. */}
          {model.radialBar.rings.map((ring, i) => (
            <Path
              // biome-ignore lint/suspicious/noArrayIndexKey: one ring per row, in data order
              key={`k${i}`}
              d={arcPath(
                model.radialBar?.cx ?? 0,
                model.radialBar?.cy ?? 0,
                ring.outer,
                ring.inner,
                0,
                model.radialBar?.sweep ?? 0,
              )}
              fill={ink}
              fillOpacity={look.frame.grid}
            />
          ))}
          {model.radialBar.ticks.map((tick) => (
            <SvgText
              key={`t${tick.label}`}
              x={tick.x}
              y={tick.y}
              fill={ink}
              fillOpacity={MUTED}
              fontSize={fontSize}
              textAnchor={tick.anchor}
            >
              {tick.label}
            </SvgText>
          ))}
          {model.radialBar.labels.map((label) => (
            <SvgText
              key={`n${label.datum}`}
              x={label.x}
              y={label.y}
              fill={ink}
              fontSize={fontSize}
              textAnchor="end"
            >
              {label.text}
            </SvgText>
          ))}
        </G>
      ) : null}
      {model.radar ? (
        <G>
          {model.radar.rings.map((ring) => (
            <Path
              key={`g${ring.label}`}
              d={ring.path}
              fill="none"
              stroke={ink}
              strokeOpacity={look.frame.grid}
            />
          ))}
          {model.radar.spokes.map((end, i) => (
            <Line
              // biome-ignore lint/suspicious/noArrayIndexKey: one spoke per row, in data order
              key={`s${i}`}
              x1={model.radar?.cx}
              y1={model.radar?.cy}
              x2={end.x}
              y2={end.y}
              stroke={ink}
              strokeOpacity={look.frame.grid}
            />
          ))}
          {model.radar.labels.map((label) => (
            <SvgText
              key={`n${label.datum}`}
              x={label.x}
              y={label.y}
              fill={ink}
              fontSize={fontSize}
              textAnchor={label.anchor}
            >
              {label.text}
            </SvgText>
          ))}
        </G>
      ) : null}
      {/* Bands under the marks, so the data stays on top of a range. */}
      <G>
        {model.references.map((reference) =>
          reference.end === undefined ? null : (
            <ReferenceBand
              key={`r${reference.label}`}
              reference={reference}
              model={model}
              ink={ink}
              fontSize={fontSize}
            />
          ),
        )}
      </G>
      <G>
        {batched?.under}
        {(batched?.rest ?? marks).map((mark) => {
          const solid = markColor(mark, series, colors, look.palette)
          const color = paint.fill(textureIndex(mark), solid)
          switch (mark.kind) {
            case 'arc':
              return <Path key={`s${mark.datum}`} d={mark.path} fill={color} />
            case 'stage':
              return <Path key={`t${mark.datum}`} d={mark.path} fill={color} />
            case 'sweep':
              return <Path key={`w${mark.series}-${mark.datum}`} d={sweepPath(mark)} fill={color} />
            case 'flow':
              return (
                <Path
                  key={`w${mark.datum}`}
                  d={flowPath(mark)}
                  fill={color}
                  fillOpacity={FLOW_OPACITY}
                />
              )
            case 'node':
              return (
                <Rect
                  key={`n${mark.node}`}
                  x={mark.x}
                  y={mark.y}
                  width={mark.width}
                  height={mark.height}
                  rx={2}
                  fill={color}
                />
              )
            case 'tile':
              return (
                <Rect
                  key={`h${mark.datum}`}
                  x={mark.x}
                  y={mark.y}
                  width={mark.width}
                  height={mark.height}
                  rx={2}
                  fill={solid}
                  fillOpacity={tileOpacity(mark.level)}
                />
              )
            case 'cell':
              return (
                <Rect
                  key={`c${mark.datum}`}
                  x={mark.x}
                  y={mark.y}
                  width={mark.width}
                  height={mark.height}
                  rx={2}
                  fill={color}
                />
              )
            case 'bar':
              return mark.end ? (
                <Path
                  key={`b${mark.series}-${mark.datum}`}
                  d={barPath(mark.x, mark.y, mark.width, mark.height, mark.end, look.bar.radius)}
                  fill={color}
                />
              ) : (
                <Rect
                  key={`b${mark.series}-${mark.datum}`}
                  x={mark.x}
                  y={mark.y}
                  width={mark.width}
                  height={mark.height}
                  fill={color}
                />
              )
            case 'candle':
              return (
                <Path
                  key={`o${mark.datum}`}
                  d={candlePath(mark)}
                  fill={isRising(mark) ? 'none' : solid}
                  stroke={solid}
                  strokeWidth={Math.min(CANDLE_STROKE, mark.width)}
                />
              )
            case 'area':
              // A series of lone values has no band to fill.
              return mark.path ? (
                <Path
                  key={`f${mark.series}`}
                  d={mark.path}
                  fill={color}
                  fillOpacity={mark.opacity}
                />
              ) : null
            case 'line':
              return (
                <Path
                  key={`l${mark.series}`}
                  d={mark.path}
                  fill="none"
                  stroke={solid}
                  strokeWidth={look.line.width}
                  strokeDasharray={look.texture ? dashOf(mark.series, look.line.width) : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )
            case 'point':
              return points ? (
                <Circle
                  key={`p${mark.series}-${mark.datum}`}
                  cx={mark.cx}
                  cy={mark.cy}
                  r={look.line.pointRadius}
                  fill={solid}
                />
              ) : null
          }
          return null
        })}
        {batched?.over}
      </G>
      {/* A radar's ring values over the fills, which would otherwise hide them. */}
      {model.radar ? (
        <G>
          {model.radar.rings.map((ring) => (
            <SvgText
              key={`v${ring.label}`}
              x={ring.x}
              y={ring.y}
              dy={fontSize * 0.35}
              fill={ink}
              fillOpacity={MUTED}
              fontSize={fontSize}
            >
              {ring.label}
            </SvgText>
          ))}
        </G>
      ) : null}
      {/* Lines over the marks, so a target is seen across the bars. */}
      <G>
        {model.references.map((reference) =>
          reference.end === undefined ? (
            <ReferenceLine
              key={`r${reference.label}`}
              reference={reference}
              model={model}
              ink={ink}
              fontSize={fontSize}
            />
          ) : null,
        )}
      </G>
      {model.endLabels ? (
        <G>
          {/* Each name in the text colour, beside a swatch of its line that carries the colour. */}
          {model.endLabels.labels.map((label) => {
            const color = seriesColor(label.series, series[label.series]?.color, look.palette)
            return (
              <G key={`e${label.series}`}>
                <Line
                  x1={label.x}
                  x2={label.x + fontSize}
                  y1={label.y}
                  y2={label.y}
                  stroke={color}
                  strokeWidth={look.line.width}
                  strokeLinecap="round"
                  strokeDasharray={look.texture ? dashOf(label.series, look.line.width) : undefined}
                />
                <SvgText
                  x={label.x + fontSize * 1.5}
                  y={label.y}
                  dy={fontSize * 0.35}
                  fill={ink}
                  fontSize={fontSize}
                >
                  {label.text}
                </SvgText>
              </G>
            )
          })}
        </G>
      ) : null}
      {model.legend?.length ? (
        <SeriesLegend
          model={model}
          series={series}
          fontSize={fontSize}
          ink={ink}
          look={look}
          id={`${id}k`}
        />
      ) : null}
      {model.candles?.key.length ? (
        <G>
          {/* Hollow and filled, in words: the two are told apart by shape before colour. */}
          {model.candles.key.map((entry) => {
            const color =
              colors?.[entry.rising ? 0 : 1] ?? seriesColor(0, series[0]?.color, look.palette)
            const side = fontSize * 0.75 - CANDLE_STROKE
            return (
              <G key={entry.label}>
                <Rect
                  x={entry.x + (fontSize - side) / 2}
                  y={entry.y + fontSize * 0.8 - side / 2}
                  width={side}
                  height={side}
                  fill={entry.rising ? 'none' : color}
                  stroke={color}
                  strokeWidth={CANDLE_STROKE}
                />
                <SvgText
                  x={entry.x + fontSize * 1.5}
                  y={entry.y + fontSize * 0.8}
                  dy={fontSize * 0.35}
                  fill={ink}
                  fontSize={fontSize}
                >
                  {entry.label}
                </SvgText>
              </G>
            )
          })}
        </G>
      ) : null}
      {model.funnel ? (
        <G>
          {model.funnel.labels.map((label) => (
            <SvgText
              key={`n${label.datum}${label.anchor}`}
              x={label.x}
              y={label.y}
              fill={ink}
              fillOpacity={label.anchor === 'start' ? MUTED : 1}
              fontSize={fontSize}
              textAnchor={label.anchor}
            >
              {label.text}
            </SvgText>
          ))}
        </G>
      ) : null}
      {model.sankey ? (
        <G>
          {model.sankey.labels.map((label) => (
            <SvgText
              key={`n${label.node}`}
              x={label.x}
              y={label.y}
              fill={ink}
              fontSize={fontSize}
              textAnchor={label.anchor}
            >
              {label.text}
            </SvgText>
          ))}
        </G>
      ) : null}
      {model.grid ? (
        <G>
          {model.grid.rowLabels.map((label) => (
            <SvgText
              key={`r${label.row}`}
              x={label.x}
              y={label.y}
              fill={ink}
              fontSize={fontSize}
              textAnchor="end"
            >
              {label.text}
            </SvgText>
          ))}
          {model.grid.columnLabels.map((label) => (
            <SvgText
              key={`c${label.column}`}
              x={label.x}
              y={label.y}
              fill={ink}
              fillOpacity={MUTED}
              fontSize={fontSize}
              textAnchor="middle"
            >
              {label.text}
            </SvgText>
          ))}
          {/* The scale: its low end, its steps from weakest to strongest, its high end. */}
          <SvgText
            x={model.grid.scale.low.x}
            y={model.grid.scale.y + fontSize * 0.85}
            fill={ink}
            fillOpacity={MUTED}
            fontSize={fontSize}
          >
            {model.grid.scale.low.text}
          </SvgText>
          {model.grid.scale.steps.map((step) => (
            <Rect
              key={`s${step.level}`}
              x={step.x}
              y={model.grid?.scale.y ?? 0}
              width={step.width}
              height={model.grid?.scale.height ?? 0}
              rx={2}
              fill={seriesColor(0, series[0]?.color, look.palette)}
              fillOpacity={tileOpacity(step.level)}
            />
          ))}
          <SvgText
            x={model.grid.scale.high.x}
            y={model.grid.scale.y + fontSize * 0.85}
            fill={ink}
            fillOpacity={MUTED}
            fontSize={fontSize}
          >
            {model.grid.scale.high.text}
          </SvgText>
        </G>
      ) : null}
      {model.tree ? (
        <G>
          {model.tree.labels.map((label) => (
            <SvgText
              key={`n${label.datum}-${label.y}`}
              x={label.x}
              y={label.y}
              fill={label.fill}
              fontSize={fontSize}
            >
              {label.text}
            </SvgText>
          ))}
          {model.tree.legend.map((key) => (
            <G key={`k${key.series}`}>
              <Rect
                x={key.x + (fontSize - block) / 2}
                y={key.y + fontSize * 0.8 - block / 2}
                width={block}
                height={block}
                rx={2}
                fill={paint.fill(
                  key.series,
                  seriesColor(key.series, colors?.[key.series], look.palette),
                )}
              />
              <SvgText
                x={key.x + fontSize * 1.5}
                y={key.y + fontSize * 0.8}
                dy={fontSize * 0.35}
                fill={ink}
                fontSize={fontSize}
              >
                {key.label}
              </SvgText>
            </G>
          ))}
        </G>
      ) : null}
      {radial ? (
        <G>
          {radial.legend.map((entry) => (
            <G key={`k${entry.datum}`}>
              <Rect
                x={entry.x}
                y={entry.y + (fontSize * 1.6 - radial.swatch) / 2}
                width={radial.swatch}
                height={radial.swatch}
                fill={paint.fill(
                  entry.tone,
                  seriesColor(entry.tone, colors?.[entry.datum], look.palette),
                )}
              />
              <SvgText
                x={entry.x + radial.swatch + fontSize / 2}
                y={entry.y + fontSize * 1.15}
                fill={ink}
                fontSize={fontSize}
              >
                {entry.label}
              </SvgText>
            </G>
          ))}
        </G>
      ) : null}
    </>
  )
  // After the body, which registers each texture it uses as it is built.
  return (
    <>
      {paint.defs()}
      {body}
    </>
  )
})

/**
 * The key above the plot. Each swatch has the shape of its series' mark, a
 * block for bars, a stroke for a line, a dot for points, so a bars-and-line
 * chart's key says which is which before colour does.
 */
function SeriesLegend({
  model,
  series,
  fontSize,
  ink,
  look,
  id,
}: {
  model: ChartModel
  series: readonly ChartSeries[]
  fontSize: number
  ink: string
  look: ResolvedChartTheme
  id: string
}) {
  const paint = texturer(id, look.texture)
  const shapes = new Map<number, 'bar' | 'line' | 'point'>()
  for (const mark of model.marks)
    if (mark.kind === 'bar' || mark.kind === 'line' || mark.kind === 'area')
      shapes.set(mark.series, mark.kind === 'bar' ? 'bar' : (shapes.get(mark.series) ?? 'line'))
    else if (mark.kind === 'point' && !shapes.has(mark.series)) shapes.set(mark.series, 'point')
  const middle = fontSize * 0.8
  // A textured block is a little larger, so a whole tile of its pattern shows.
  const block = fontSize * (look.texture ? 1 : 0.75)
  const keys = (model.legend ?? []).map((key) => {
    const color = seriesColor(key.series, series[key.series]?.color, look.palette)
    const shape = shapes.get(key.series) ?? 'bar'
    const cy = key.y + middle
    return (
      <G key={`k${key.series}`}>
        {shape === 'line' ? (
          <Line
            x1={key.x}
            x2={key.x + fontSize}
            y1={cy}
            y2={cy}
            stroke={color}
            strokeWidth={look.line.width}
            strokeLinecap="round"
            strokeDasharray={look.texture ? dashOf(key.series, look.line.width) : undefined}
          />
        ) : shape === 'point' ? (
          <Circle cx={key.x + fontSize / 2} cy={cy} r={look.line.pointRadius} fill={color} />
        ) : (
          <Rect
            x={key.x + (fontSize - block) / 2}
            y={cy - block / 2}
            width={block}
            height={block}
            rx={2}
            fill={paint.fill(key.series, color)}
          />
        )}
        <SvgText
          x={key.x + fontSize * 1.5}
          y={cy}
          dy={fontSize * 0.35}
          fill={ink}
          fontSize={fontSize}
        >
          {key.label}
        </SvgText>
      </G>
    )
  })
  return (
    <G>
      {paint.defs()}
      {keys}
    </G>
  )
}

interface ReferenceProps {
  reference: PlacedReference
  model: ChartModel
  ink: string
  fontSize: number
}

/** A dashed line across the plot, labelled outside it. */
function ReferenceLine({ reference, model, ink, fontSize }: ReferenceProps) {
  const { plot, horizontal } = model
  const at = reference.start
  return (
    <G>
      <Line
        x1={horizontal ? at : plot.x}
        x2={horizontal ? at : plot.x + plot.width}
        y1={horizontal ? plot.y : at}
        y2={horizontal ? plot.y + plot.height : at}
        stroke={ink}
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <ReferenceLabel reference={reference} model={model} ink={ink} fontSize={fontSize} />
    </G>
  )
}

/** A shaded range across the plot, labelled outside it. */
function ReferenceBand({ reference, model, ink, fontSize }: ReferenceProps) {
  const { plot, horizontal } = model
  const lo = Math.min(reference.start, reference.end ?? reference.start)
  const size = Math.abs((reference.end ?? reference.start) - reference.start)
  return (
    <G>
      <Rect
        x={horizontal ? lo : plot.x}
        y={horizontal ? plot.y : lo}
        width={horizontal ? size : plot.width}
        height={horizontal ? plot.height : size}
        fill={ink}
        fillOpacity={0.06}
      />
      <ReferenceLabel reference={reference} model={model} ink={ink} fontSize={fontSize} />
    </G>
  )
}

/**
 * The label outside the plot, where the model left room for it: right of
 * an upright chart, level with the line or the band's middle, or above a
 * horizontal one. Inside, it would cover the data it is read against.
 */
function ReferenceLabel({ reference, model, ink, fontSize }: ReferenceProps) {
  const { plot, horizontal } = model
  const at = reference.end === undefined ? reference.start : (reference.start + reference.end) / 2
  return horizontal ? (
    <SvgText x={at} y={plot.y - fontSize / 2} fill={ink} fontSize={fontSize} textAnchor="middle">
      {reference.label}
    </SvgText>
  ) : (
    <SvgText
      // Past the right axis' labels or the end labels, which the margin left room for.
      x={
        plot.x +
        plot.width +
        (model.rightAxis?.width ?? 0) +
        (model.endLabels?.width ?? 0) +
        fontSize / 2
      }
      y={at}
      dy={fontSize * 0.35}
      fill={ink}
      fontSize={fontSize}
    >
      {reference.label}
    </SvgText>
  )
}

function sliceColor(
  model: ChartModel,
  datum: number,
  colors: readonly (string | undefined)[] | undefined,
  palette: readonly string[],
): string | undefined {
  const mark = model.marks.find((entry) => entry.kind === 'arc' && entry.datum === datum)
  return mark?.kind === 'arc' ? seriesColor(mark.tone, colors?.[datum], palette) : undefined
}

/**
 * A slice takes its datum's colour, a treemap cell its top-level group's;
 * a bar, line or dot its series'.
 */
function markColor(
  mark: ChartModel['marks'][number],
  series: readonly ChartSeries[],
  colors: readonly (string | undefined)[] | undefined,
  palette: readonly string[],
): string {
  if (mark.kind === 'arc') return seriesColor(mark.tone, colors?.[mark.datum], palette)
  if (mark.kind === 'cell') return seriesColor(mark.tone, colors?.[mark.tone], palette)
  if (mark.kind === 'candle')
    return colors?.[isRising(mark) ? 0 : 1] ?? seriesColor(0, series[0]?.color, palette)
  return seriesColor(mark.series, series[mark.series]?.color, palette)
}

/**
 * The active datum: a band behind it, a ring on each line's value, and a
 * box listing every series there. Dark with light text so it reads on a
 * light or a dark page alike; the swatch is not the only cue, as each row
 * names its series.
 */
function Tooltip({
  model,
  series,
  datum,
  fontSize,
  ink,
  format,
  points,
  colors,
  look,
  id,
}: {
  model: ChartModel
  series: readonly ChartSeries[]
  datum: number
  fontSize: number
  ink: string
  look: ResolvedChartTheme
  format?: (value: number) => string
  points: boolean
  colors?: readonly (string | undefined)[]
  id: string
}) {
  const title = datumTitle(model, datum)
  const tone = model.tree?.tone[datum]
  const paint = texturer(id, look.texture)
  const rows = datumRows(model, series, datum, format, look.palette).map((row) =>
    model.radial
      ? { ...row, color: sliceColor(model, datum, colors, look.palette) ?? row.color }
      : tone !== undefined
        ? { ...row, color: seriesColor(tone, colors?.[tone], look.palette) }
        : row,
  )
  // Each swatch in its mark's texture: a slice's or group's, a filled
  // series' own, and plain for a line, whose dash a block cannot show.
  const slice = model.marks.find((mark) => mark.kind === 'arc' && mark.datum === datum)
  const filled = new Set(
    model.marks.flatMap((mark) =>
      mark.kind === 'bar' || mark.kind === 'area' || mark.kind === 'sweep' ? [mark.series] : [],
    ),
  )
  const swatches = rows.map((row, i) =>
    paint.fill(slice?.kind === 'arc' ? slice.tone : (tone ?? (filled.has(i) ? i : 0)), row.color),
  )
  const tile = model.grid
    ? model.marks.find((mark) => mark.kind === 'tile' && mark.datum === datum)
    : undefined
  const outline =
    model.tree?.rects[datum] ??
    (tile?.kind === 'tile'
      ? { x: tile.x, y: tile.y, width: tile.width, height: tile.height }
      : undefined)
  const box = tooltipBox(model, title, rows, fontSize, datum)
  const center = model.centers[datum] as number
  const band =
    model.centers.length > 1
      ? Math.abs((model.centers[1] as number) - (model.centers[0] as number))
      : model.plot.width
  return (
    <G>
      {paint.defs()}
      {model.radialBar ? (
        <Path
          d={arcPath(
            model.radialBar.cx,
            model.radialBar.cy,
            (model.radialBar.rings[datum]?.outer ?? 0) + 1,
            Math.max(0, (model.radialBar.rings[datum]?.inner ?? 0) - 1),
            0,
            model.radialBar.sweep,
          )}
          fill="none"
          stroke={ink}
          strokeWidth={2}
        />
      ) : model.radar ? (
        <Line
          x1={model.radar.cx}
          y1={model.radar.cy}
          x2={model.radar.spokes[datum]?.x}
          y2={model.radar.spokes[datum]?.y}
          stroke={ink}
          strokeOpacity={0.5}
          strokeWidth={2}
        />
      ) : model.sankey ? (
        model.marks.map((mark) =>
          mark.kind === 'flow' && mark.datum === datum ? (
            <Path
              key="active"
              d={flowPath(mark)}
              fill={rows[0]?.color}
              fillOpacity={1 - (1 - FLOW_OPACITY) / 2}
              stroke={ink}
              strokeWidth={1.5}
            />
          ) : null,
        )
      ) : model.tree || model.grid ? (
        outline ? (
          <Rect
            x={outline.x - 1}
            y={outline.y - 1}
            width={outline.width + 2}
            height={outline.height + 2}
            rx={3}
            fill="none"
            stroke={ink}
            strokeWidth={2}
          />
        ) : null
      ) : model.radial ? (
        model.marks.map((mark) =>
          mark.kind === 'arc' && mark.datum === datum ? (
            <Path key="active" d={mark.path} fill="none" stroke={ink} strokeWidth={2} />
          ) : null,
        )
      ) : model.xColumn ? null : model.horizontal ? (
        <Rect
          x={model.plot.x}
          y={center - band / 2}
          width={model.plot.width}
          height={band}
          fill={ink}
          fillOpacity={0.08}
        />
      ) : (
        <Rect
          x={center - band / 2}
          y={model.plot.y}
          width={band}
          height={model.plot.height}
          fill={ink}
          fillOpacity={0.08}
        />
      )}
      {model.marks.map((mark) =>
        mark.kind === 'point' && mark.datum === datum ? (
          <Circle
            key={`a${mark.series}`}
            cx={mark.cx}
            cy={mark.cy}
            r={look.line.pointRadius + (points ? 1 : 0)}
            fill="#ffffff"
            stroke={rows[mark.series]?.color}
            strokeWidth={2}
          />
        ) : null,
      )}
      <Rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={4}
        fill="#111827"
        fillOpacity={0.92}
      />
      <SvgText
        x={box.x + box.padding}
        y={box.y + box.padding + box.lineHeight * 0.75}
        fill="#ffffff"
        fontSize={fontSize}
        fontWeight="bold"
      >
        {title}
      </SvgText>
      {rows.map((row, i) => {
        const baseline = box.y + box.padding + box.lineHeight * (i + 1.75)
        return (
          <G key={row.label}>
            {/* A candle's four prices are one mark; a funnel's or a treemap's share has no mark of its own, so no colour to match. */}
            {model.candles || ((model.funnel || model.tree || model.sankey) && i > 0) ? null : (
              <Rect
                x={box.x + box.padding}
                y={baseline - fontSize * 0.75}
                width={fontSize * 0.7}
                height={fontSize * 0.7}
                fill={swatches[i]}
              />
            )}
            <SvgText
              x={box.x + box.padding + fontSize}
              y={baseline}
              fill="#ffffff"
              fontSize={fontSize}
            >
              {`${row.label}: ${row.value}`}
            </SvgText>
          </G>
        )
      })}
    </G>
  )
}
