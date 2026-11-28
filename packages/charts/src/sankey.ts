// Sankey layout: nodes in columns, joined by flows whose thickness is their
// value. It returns the same `ChartModel` as the other charts, one datum
// per flow in data order, so the table has a row per flow (from, to,
// value) and the arrow keys step through the flows in that order. Two
// series, as a treemap has: the flow's value, and its share of what leaves
// its source. What only a Sankey has, its nodes and which flow joins which,
// is in `sankey`.

import { percent } from './funnel.ts'
import { type ChartModel, type ChartSeries, type Mark, rowValue } from './model.ts'

export interface SankeyValue {
  /** The field of each flow that holds its value. */
  key: string
  /** What the value is, read with each flow: "Users: 1,200". */
  label: string
  format?: (value: number) => string
}

export interface SankeyChartInput {
  /** One row per flow. */
  data: readonly Record<string, unknown>[]
  /** The field naming the node a flow leaves; `'source'` by default. */
  source?: string
  /** The field naming the node a flow enters; `'target'` by default. */
  target?: string
  value: SankeyValue
  /**
   * The nodes, in the order each column stacks them top to bottom;
   * otherwise in the order the flows first name them.
   */
  nodes?: readonly string[]
  width: number
  height: number
  fontSize?: number
}

export interface SankeyNode {
  name: string
  /** Its column, counted from the left. */
  column: number
  /** What flows in and what flows out, of the drawn flows' positive values. */
  in: number
  out: number
  x: number
  y: number
  width: number
  height: number
}

export interface SankeyLabel {
  node: number
  x: number
  y: number
  text: string
  /** Right of the node, or left of it in the last column. */
  anchor: 'start' | 'end'
}

export interface Sankey {
  nodes: SankeyNode[]
  /** Each flow's source and target node, or -1 for one that names none. */
  from: number[]
  to: number[]
  labels: SankeyLabel[]
  /**
   * Flows not drawn, though listed: one back to its own column or an
   * earlier one, which a left-to-right layout has no room for.
   */
  back: number[]
}

export type SankeyModel = ChartModel & { sankey: Sankey }

/** The second series' label, read in the table and with each flow. */
export const SANKEY_SHARE_LABEL = 'Share of its source'

/** The value series and the share series, each with its own format. */
export function sankeySeries(value: SankeyValue): ChartSeries[] {
  return [
    { key: value.key, label: value.label, format: value.format },
    { key: `${value.key}:share`, label: SANKEY_SHARE_LABEL, format: percent },
  ]
}

/** A node's width: as thin as reads as a bar, so the flows have the room. */
export const NODE_WIDTH = 12

/**
 * A flow's fill: translucent, so where flows cross both stay in sight and
 * the nodes read as the solid ends of them.
 */
export const FLOW_OPACITY = 0.4

const round = (value: number) => Math.round(value * 100) / 100

type Flow = Extract<Mark, { kind: 'flow' }>

/**
 * A flow as a filled band: its top and bottom edges each a cubic curve,
 * level where it leaves and where it enters, bending half way across.
 */
export function flowPath(flow: Flow): string {
  const { x0, x1, y0, y1, width } = flow
  const mid = round((x0 + x1) / 2)
  const half = width / 2
  const a = round(y0 - half)
  const b = round(y1 - half)
  const c = round(y1 + half)
  const d = round(y0 + half)
  return (
    `M${x0},${a}C${mid},${a} ${mid},${b} ${x1},${b}` +
    `L${x1},${c}C${mid},${c} ${mid},${d} ${x0},${d}Z`
  )
}

/** The flow's middle line at `x`, between its ends, or undefined outside them. */
function centreAt(flow: Flow, x: number): number | undefined {
  const { x0, x1, y0, y1 } = flow
  if (x < x0 || x > x1 || x1 <= x0) return undefined
  // x along the curve is (x0, mid, mid, x1) in Bernstein form: it only
  // grows, so halving finds the t for any x.
  const mid = (x0 + x1) / 2
  const at = (t: number, p0: number, p1: number, p2: number, p3: number) => {
    const u = 1 - t
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
  }
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const t = (lo + hi) / 2
    if (at(t, x0, mid, mid, x1) < x) lo = t
    else hi = t
  }
  return at((lo + hi) / 2, y0, y0, y1, y1)
}

export function sankeyChartModel(input: SankeyChartInput): SankeyModel {
  const fontSize = input.fontSize ?? 12
  const sourceKey = input.source ?? 'source'
  const targetKey = input.target ?? 'target'
  const name = (value: unknown) =>
    value === undefined || value === null ? undefined : String(value)

  // The nodes as given, then any a flow names that the list left out, in
  // the order the flows name them.
  const names: string[] = [...(input.nodes ?? [])]
  const index = new Map(names.map((entry, i) => [entry, i]))
  const add = (entry: string | undefined) => {
    if (entry === undefined || index.has(entry)) return
    index.set(entry, names.length)
    names.push(entry)
  }
  for (const row of input.data) {
    add(name(row[sourceKey]))
    add(name(row[targetKey]))
  }
  const count = input.data.length
  const from = input.data.map((row) => index.get(name(row[sourceKey]) ?? '') ?? -1)
  const to = input.data.map((row) => index.get(name(row[targetKey]) ?? '') ?? -1)
  const values = input.data.map((row) => rowValue(row, input.value.key))

  // A flow is laid out when it joins two nodes with something positive.
  const laid = values.map(
    (value, i) =>
      value !== undefined &&
      value > 0 &&
      (from[i] as number) >= 0 &&
      (to[i] as number) >= 0 &&
      from[i] !== to[i],
  )

  // Columns by the longest run of flows into each node, so every flow runs
  // left to right. A cycle has no such order: its nodes keep the column
  // their other flows give them, and a flow round it is not drawn.
  const n = names.length
  const outs: number[][] = names.map(() => [])
  const ins: number[][] = names.map(() => [])
  for (let i = 0; i < count; i++) {
    if (!laid[i]) continue
    outs[from[i] as number]?.push(i)
    ins[to[i] as number]?.push(i)
  }
  const column = new Array<number>(n).fill(0)
  const waiting = ins.map((list) => list.length)
  const queue = names.map((_, i) => i).filter((i) => waiting[i] === 0)
  const done = new Array<boolean>(n).fill(false)
  const visit = (node: number) => {
    done[node] = true
    for (const flow of outs[node] ?? []) {
      const next = to[flow] as number
      if (done[next]) continue
      column[next] = Math.max(column[next] as number, (column[node] as number) + 1)
      waiting[next] = (waiting[next] as number) - 1
      if (waiting[next] === 0) queue.push(next)
    }
  }
  for (;;) {
    while (queue.length) visit(queue.shift() as number)
    // What is left is in a cycle: take its first node as if nothing came in.
    const stuck = done.indexOf(false)
    if (stuck < 0) break
    queue.push(stuck)
  }
  const back: number[] = []
  for (let i = 0; i < count; i++) {
    if (!laid[i]) continue
    if ((column[to[i] as number] as number) <= (column[from[i] as number] as number)) {
      laid[i] = false
      back.push(i)
    }
  }
  // Where everything ends sits at the right, so the outcomes line up.
  const outFlows = (node: number) => (outs[node] ?? []).filter((flow) => laid[flow])
  const inFlows = (node: number) => (ins[node] ?? []).filter((flow) => laid[flow])
  const last = Math.max(0, ...column)
  for (let i = 0; i < n; i++)
    if (outFlows(i).length === 0 && inFlows(i).length > 0) column[i] = last
  const columns = last + 1

  const sum = (flows: readonly number[]) =>
    flows.reduce((total, flow) => total + (values[flow] as number), 0)
  const inTotal = names.map((_, i) => sum(inFlows(i)))
  const outTotal = names.map((_, i) => sum(outFlows(i)))
  const size = names.map((_, i) => Math.max(inTotal[i] as number, outTotal[i] as number))

  // A node's label sits beside it at its middle, so nodes are a line apart.
  const padding = Math.round(fontSize * 1.25)
  const plot = { x: 0, y: 0, width: input.width, height: input.height }
  const stacks: number[][] = Array.from({ length: columns }, () => [])
  for (let i = 0; i < n; i++) stacks[column[i] as number]?.push(i)
  // One scale for every column, the tightest, so a value is one thickness throughout.
  let scale = Number.POSITIVE_INFINITY
  for (const stack of stacks) {
    const total = stack.reduce((all, i) => all + (size[i] as number), 0)
    if (total > 0) scale = Math.min(scale, (plot.height - (stack.length - 1) * padding) / total)
  }
  if (!Number.isFinite(scale) || scale < 0) scale = 0
  const step = columns > 1 ? (plot.width - NODE_WIDTH) / (columns - 1) : 0
  const nodes: SankeyNode[] = names.map((entry, i) => ({
    name: entry,
    column: column[i] as number,
    in: inTotal[i] as number,
    out: outTotal[i] as number,
    x: round(columns > 1 ? plot.x + (column[i] as number) * step : (plot.width - NODE_WIDTH) / 2),
    y: 0,
    width: NODE_WIDTH,
    height: round((size[i] as number) * scale),
  }))
  // Each column stacked in the nodes' order and centred, so the reader's
  // order is the drawing's.
  for (const stack of stacks) {
    const total = stack.reduce((all, i) => all + (nodes[i]?.height ?? 0), 0)
    let y = plot.y + (plot.height - total - (stack.length - 1) * padding) / 2
    for (const i of stack) {
      const node = nodes[i] as SankeyNode
      node.y = round(y)
      y += node.height + padding
    }
  }

  // Where each flow leaves and enters: stacked down its node in the order
  // of the middle of the node at its other end, so the flows do not cross
  // at the nodes, and a flow to a tall node low down leaves below one to a
  // short node higher up, which by their tops it would not.
  const leave = new Array<number>(count).fill(0)
  const enter = new Array<number>(count).fill(0)
  const middle = (node: number) => (nodes[node]?.y ?? 0) + (nodes[node]?.height ?? 0) / 2
  const byY = (end: number[]) => (a: number, b: number) =>
    middle(end[a] as number) - middle(end[b] as number) || a - b
  for (let i = 0; i < n; i++) {
    let y = nodes[i]?.y ?? 0
    for (const flow of outFlows(i).sort(byY(to))) {
      const width = (values[flow] as number) * scale
      leave[flow] = y + width / 2
      y += width
    }
    y = nodes[i]?.y ?? 0
    for (const flow of inFlows(i).sort(byY(from))) {
      const width = (values[flow] as number) * scale
      enter[flow] = y + width / 2
      y += width
    }
  }

  // The flows under the nodes, so a node's edge is never hidden by one.
  const marks: Mark[] = []
  for (let i = 0; i < count; i++) {
    if (!laid[i]) continue
    const source = nodes[from[i] as number] as SankeyNode
    const target = nodes[to[i] as number] as SankeyNode
    marks.push({
      kind: 'flow',
      series: 0,
      datum: i,
      x0: round(source.x + source.width),
      x1: round(target.x),
      y0: round(leave[i] as number),
      y1: round(enter[i] as number),
      width: round((values[i] as number) * scale),
    })
  }
  for (const [i, node] of nodes.entries())
    if (node.height > 0)
      marks.push({
        kind: 'node',
        series: 0,
        node: i,
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
      })

  // Names right of their nodes, the last column's left of them, so every
  // name is inside the chart.
  const gap = fontSize / 2
  const labels: SankeyLabel[] = nodes.flatMap((node, i) =>
    node.height > 0 || node.in > 0 || node.out > 0
      ? [
          {
            node: i,
            x: round(
              node.column === last && columns > 1 ? node.x - gap : node.x + node.width + gap,
            ),
            y: round(node.y + node.height / 2 + fontSize * 0.35),
            text: node.name,
            anchor: node.column === last && columns > 1 ? ('end' as const) : ('start' as const),
          },
        ]
      : [],
  )

  const shares = values.map((value, i) => {
    const whole = outTotal[from[i] as number] ?? 0
    return value === undefined || whole <= 0 || !laid[i] ? undefined : value / whole
  })
  const flows = marks.filter((mark): mark is Flow => mark.kind === 'flow')
  const flowOf = new Map(flows.map((flow) => [flow.datum, flow]))
  const centers = input.data.map((_, i) => {
    const flow = flowOf.get(i)
    return flow ? round((flow.x0 + flow.x1) / 2) : 0
  })

  return {
    width: input.width,
    height: input.height,
    plot,
    categories: from.map((node) => names[node] ?? ''),
    values: [values, shares],
    marks,
    xTicks: [],
    yTicks: [],
    centers,
    // On a node, its largest flow, out first, so a node is a target too;
    // between nodes, the flow under the point whose middle is nearest,
    // where flows cross, so each can be had by pointing along its middle.
    datumAt(x: number, y = 0) {
      const slack = 4
      for (const [i, node] of nodes.entries()) {
        if (
          x < node.x - slack ||
          x > node.x + node.width + slack ||
          y < node.y - slack ||
          y > node.y + node.height + slack
        )
          continue
        const own = outFlows(i).length ? outFlows(i) : inFlows(i)
        let best = -1
        for (const flow of own)
          if (best < 0 || (values[flow] as number) > (values[best] as number)) best = flow
        if (best >= 0) return best
      }
      let found = -1
      let nearest = Number.POSITIVE_INFINITY
      for (const flow of flows) {
        const centre = centreAt(flow, x)
        if (centre === undefined) continue
        const off = Math.abs(y - centre)
        if (off <= Math.max(flow.width / 2, slack) && off < nearest) {
          found = flow.datum
          nearest = off
        }
      }
      return found
    },
    sankey: { nodes, from, to, labels, back },
    references: [],
  }
}
