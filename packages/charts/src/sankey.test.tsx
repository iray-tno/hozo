import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { datumSentence } from './active.ts'
import { SankeyChart } from './index.tsx'
import type { Mark } from './model.ts'
import { interpolateModel } from './motion.ts'
import { flowPath, NODE_WIDTH, sankeyChartModel, sankeySeries } from './sankey.ts'
import { chartSummary } from './summary.ts'

const data = [
  { source: 'Visit', target: 'Signup', users: 400 },
  { source: 'Visit', target: 'Left', users: 600 },
  { source: 'Signup', target: 'Trial', users: 300 },
  { source: 'Signup', target: 'Left', users: 100 },
  { source: 'Trial', target: 'Paid', users: 120 },
  { source: 'Trial', target: 'Left', users: 180 },
]
const value = { key: 'users', label: 'Users' }
const input = { data, value, width: 600, height: 300 }
const series = sankeySeries(value)
const near = (a: number, b: number, by = 0.05) => Math.abs(a - b) < by
type Flow = Extract<Mark, { kind: 'flow' }>
const flows = (marks: readonly Mark[]) => marks.filter((mark): mark is Flow => mark.kind === 'flow')

test('nodes stand in columns by the longest run of flows into them, the ends at the right', () => {
  const { sankey } = sankeyChartModel(input)
  assert.deepEqual(
    sankey.nodes.map((node) => [node.name, node.column]),
    [
      ['Visit', 0],
      ['Signup', 1],
      ['Left', 3],
      ['Trial', 2],
      ['Paid', 3],
    ],
  )
  const [visit, , left, , paid] = sankey.nodes
  assert.equal(visit?.x, 0)
  assert.equal(left?.x, 600 - NODE_WIDTH)
  assert.equal(paid?.x, 600 - NODE_WIDTH)
  // `nodes` orders a column top to bottom.
  const ordered = sankeyChartModel({
    ...input,
    nodes: ['Visit', 'Signup', 'Trial', 'Paid', 'Left'],
  })
  const at = (name: string) => ordered.sankey.nodes.find((node) => node.name === name)?.y ?? 0
  assert.ok(at('Paid') < at('Left'))
})

test('a flow is as thick as its value, and a node as what passes through it', () => {
  const model = sankeyChartModel(input)
  const [visitSignup, visitLeft] = flows(model.marks)
  assert.ok(visitSignup && visitLeft)
  assert.ok(near(visitLeft.width / visitSignup.width, 600 / 400, 0.01))
  const nodes = model.sankey.nodes
  const [visit, signup, left] = nodes
  assert.ok(visit && signup && left)
  assert.ok(near(visit.height, visitSignup.width + visitLeft.width, 0.05))
  assert.ok(near(left.height / visit.height, 880 / 1000, 0.01))
  assert.deepEqual([signup.in, signup.out], [400, 400])
  // Every node inside the chart.
  for (const node of nodes) assert.ok(node.y >= 0 && node.y + node.height <= 300.01, node.name)
})

test('flows leave and enter their nodes stacked, in the order of the node at the other end', () => {
  const model = sankeyChartModel({ ...input, nodes: ['Visit', 'Signup', 'Trial', 'Paid', 'Left'] })
  const all = flows(model.marks)
  const { nodes, from, to } = model.sankey
  // Each node's flows fill it edge to edge without overlapping, ordered by
  // the middles of the nodes at their other ends, so few cross.
  const check = (node: number, side: 'out' | 'in') => {
    const own = all
      .filter((flow) => (side === 'out' ? from : to)[flow.datum] === node)
      .sort((a, b) => (side === 'out' ? a.y0 - b.y0 : a.y1 - b.y1))
    const other = own.map((flow) => {
      const at = nodes[(side === 'out' ? to : from)[flow.datum] as number]
      return (at?.y ?? 0) + (at?.height ?? 0) / 2
    })
    assert.deepEqual(
      other,
      [...other].sort((a, b) => a - b),
    )
    let y = nodes[node]?.y ?? 0
    for (const flow of own) {
      const middle = side === 'out' ? flow.y0 : flow.y1
      assert.ok(near(middle - flow.width / 2, y), `${nodes[node]?.name} ${side}`)
      y += flow.width
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    check(i, 'out')
    check(i, 'in')
  }
  // Left's top is above Signup's but its middle below, so Visit's flow to it leaves below.
  const [toSignup, toLeft] = all
  const visit = nodes[0]
  assert.ok(toSignup && toLeft && visit)
  assert.ok(toLeft.y0 > toSignup.y0)
  assert.equal(toSignup.x0, visit.x + NODE_WIDTH)
  assert.equal(toLeft.x1, nodes[4]?.x)
})

test('a flow is drawn as a band whose edges bend half way', () => {
  const path = flowPath({
    kind: 'flow',
    series: 0,
    datum: 0,
    x0: 10,
    x1: 110,
    y0: 20,
    y1: 80,
    width: 10,
  })
  assert.equal(path, 'M10,15C60,15 60,75 110,75L110,85C60,85 60,25 10,25Z')
})

test('names sit right of their nodes, and left of them in the last column', () => {
  const model = sankeyChartModel(input)
  const anchors = Object.fromEntries(model.sankey.labels.map((label) => [label.text, label.anchor]))
  assert.deepEqual(anchors, {
    Visit: 'start',
    Signup: 'start',
    Left: 'end',
    Trial: 'start',
    Paid: 'end',
  })
  const left = model.sankey.labels.find((label) => label.text === 'Left')
  assert.ok(left && left.x < 600 - NODE_WIDTH)
})

test('a flow back to an earlier node is listed but not drawn, and a cycle still lays out', () => {
  const back = [...data, { source: 'Trial', target: 'Visit', users: 50 }]
  const model = sankeyChartModel({ ...input, data: back })
  assert.deepEqual(model.sankey.back, [6])
  assert.equal(
    flows(model.marks).some((flow) => flow.datum === 6),
    false,
  )
  assert.equal(model.values[0]?.[6], 50)
  assert.match(
    chartSummary(model, series),
    /1 flow runs back to an earlier node, listed but not drawn\.$/,
  )
  const cycle = sankeyChartModel({
    ...input,
    data: [
      { source: 'A', target: 'B', users: 5 },
      { source: 'B', target: 'A', users: 3 },
    ],
  })
  assert.deepEqual(
    cycle.sankey.nodes.map((node) => node.column),
    [0, 1],
  )
  assert.deepEqual(cycle.sankey.back, [1])
})

test('a flow without a value has no band, and is read as having none', () => {
  const gap = data.map((row, i) => (i === 3 ? { ...row, users: null } : row))
  const model = sankeyChartModel({ ...input, data: gap })
  assert.equal(
    flows(model.marks).some((flow) => flow.datum === 3),
    false,
  )
  assert.equal(
    datumSentence(model, series, 3),
    'Signup to Left. Users: No value. Share of its source: No value.',
  )
  assert.match(chartSummary(model, series), /1 without a value\./)
})

test('the pointer picks the flow under it, a node its largest flow, and empty space nothing', () => {
  const model = sankeyChartModel(input)
  for (const flow of flows(model.marks)) {
    // Just past its source, where the flows out of a node lie side by side;
    // further on, a flow that skips a column passes behind that column's node.
    assert.equal(model.datumAt(flow.x0 + 8, flow.y0), flow.datum, `flow ${flow.datum}`)
  }
  // Half way, Visit to Left overlaps Signup to Trial; along its middle it is still the one.
  const toLeft = flows(model.marks)[1]
  assert.ok(toLeft)
  assert.equal(model.datumAt(300, (toLeft.y0 + toLeft.y1) / 2), 1)
  const visit = model.sankey.nodes[0]
  assert.ok(visit)
  assert.equal(model.datumAt(visit.x + 6, visit.y + visit.height / 2), 1, 'Visit to Left, 600')
  const paid = model.sankey.nodes[4]
  assert.ok(paid)
  assert.equal(model.datumAt(paid.x + 6, paid.y + 1), 4, 'an end takes the flow into it')
  assert.equal(model.datumAt(300, 1), -1)
})

test('a flow is read by both ends, its value and its share of what leaves its source', () => {
  const model = sankeyChartModel(input)
  assert.equal(
    datumSentence(model, series, 0),
    'Visit to Signup. Users: 400. Share of its source: 40%.',
  )
  assert.equal(
    chartSummary(model, series),
    '6 flows between 5 nodes. In: Visit 1000. Out: Left 880, Paid 120. ' +
      'Largest flow: Visit to Left 600.',
  )
})

test('a change of value blends each flow and node', () => {
  const from = sankeyChartModel(input)
  const to = sankeyChartModel({
    ...input,
    data: data.map((row, i) => (i === 0 ? { ...row, users: 800 } : row)),
  })
  const half = interpolateModel(from, to, 0.5)
  const width = (model: { marks: Mark[] }) => flows(model.marks)[0]?.width ?? 0
  assert.ok(near(width(half), (width(from) + width(to)) / 2, 0.02))
  const node = (model: { marks: Mark[] }) =>
    model.marks.find((mark) => mark.kind === 'node' && mark.node === 1)
  const a = node(from)
  const b = node(to)
  const c = node(half)
  assert.ok(a?.kind === 'node' && b?.kind === 'node' && c?.kind === 'node')
  assert.ok(near(c.height, (a.height + b.height) / 2, 0.02))
})

test('the rendered chart: a table row per flow, from and to, and every flow and node drawn', () => {
  const html = renderToStaticMarkup(
    <SankeyChart accessibilityLabel="Signups" data={data} value={value} width={600} height={300} />,
  )
  assert.match(
    html,
    /<th scope="col">From<\/th><th scope="col">To<\/th><th scope="col">Users<\/th>/,
  )
  assert.match(html, /<th scope="row">Visit<\/th><td>Signup<\/td><td>400<\/td><td>40%<\/td>/)
  assert.match(html, /6 flows between 5 nodes\./)
  assert.equal(html.match(/fill-opacity="0.4"/g)?.length, 6)
  assert.match(html, />Paid<\/text>/)
})
