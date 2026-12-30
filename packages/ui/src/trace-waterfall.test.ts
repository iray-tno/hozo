import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  formatTraceDuration,
  layoutTraceWaterfall,
  type TraceSpan,
  TraceWaterfall,
  traceScaleTicks,
} from './index.ts'

const SPANS: TraceSpan[] = [
  { id: 'build', label: 'CI workflow', startMs: 1000, durationMs: 4000, group: 'ci' },
  {
    id: 'lint',
    parentId: 'build',
    label: 'biome lint',
    startMs: 1000,
    durationMs: 800,
    status: 'ok',
    group: 'ci',
  },
  {
    id: 'test',
    parentId: 'build',
    label: 'unit tests',
    startMs: 1800,
    durationMs: 3200,
    status: 'error',
    group: 'ci',
    detail: '1 test failed in code-diff.test.ts',
  },
  {
    id: 'ios',
    parentId: 'test',
    label: 'ios simulator',
    startMs: 2200,
    durationMs: 2800,
    status: 'error',
    group: 'device',
  },
]

test('layoutTraceWaterfall builds depth-first rows, percentages, and self durations', () => {
  const layout = layoutTraceWaterfall(SPANS)
  assert.equal(layout.originMs, 1000)
  assert.equal(layout.totalDurationMs, 4000)
  assert.equal(layout.errorCount, 2)
  assert.deepEqual(
    layout.rows.map((r) => [r.span.id, r.depth, r.offsetPercent, r.widthPercent, r.selfDurationMs]),
    [
      ['build', 0, 0, 100, 0],
      ['lint', 1, 0, 20, 800],
      ['test', 1, 20, 80, 400],
      ['ios', 2, 30, 70, 2800],
    ],
  )
})

test('layoutTraceWaterfall respects collapsed parent spans and onlyErrors filter', () => {
  const collapsed = layoutTraceWaterfall(SPANS, { collapsedIds: ['test'] })
  assert.deepEqual(
    collapsed.rows.map((r) => r.span.id),
    ['build', 'lint', 'test'],
  )
  assert.equal(collapsed.rows[2]?.collapsed, true)

  const errorsOnly = layoutTraceWaterfall(SPANS, { onlyErrors: true })
  assert.deepEqual(
    errorsOnly.rows.map((r) => r.span.id),
    ['build', 'test', 'ios'],
  )
})

test('formatTraceDuration and traceScaleTicks format sub-ms, ms, seconds, and minutes', () => {
  assert.equal(formatTraceDuration(0), '0 ms')
  assert.equal(formatTraceDuration(0.42), '0.4 ms')
  assert.equal(formatTraceDuration(250), '250 ms')
  assert.equal(formatTraceDuration(2450), '2.45 s')
  assert.equal(formatTraceDuration(75_000), '1m 15s')
  assert.deepEqual(
    traceScaleTicks(4000, 2).map((t) => [t.percent, t.label]),
    [
      [0, '0 ms'],
      [50, '2.00 s'],
      [100, '4.00 s'],
    ],
  )
})

test('TraceWaterfall renders accessible rows, summary badges, and selected span inspector', () => {
  const html = renderToStaticMarkup(
    createElement(TraceWaterfall, {
      title: 'Pull request CI',
      spans: SPANS,
      defaultSelectedId: 'test',
      className: 'CUSTOM_TRACE',
    }),
  )
  assert.match(html, /aria-label="Trace waterfall: Pull request CI"/)
  assert.match(html, /\bCUSTOM_TRACE\b/)
  assert.match(html, /4 spans/)
  assert.match(html, /4\.00 s/)
  assert.match(html, /2 errors/)
  assert.match(html, /1 test failed in code-diff\.test\.ts/)
  assert.match(html, /Self: 400 ms/)
  assert.match(html, /bg-hozo-danger/)
})

test('TraceWaterfall renders emptyMessage when spans array is empty', () => {
  const html = renderToStaticMarkup(
    createElement(TraceWaterfall, {
      spans: [],
      emptyMessage: 'No jobs recorded.',
    }),
  )
  assert.match(html, /No jobs recorded\./)
})

test('formatTraceDuration picks its unit by the rounded number', () => {
  assert.deepEqual([0.04, 0.97, 999.6, 59_994, 59_999, 119_600].map(formatTraceDuration), [
    '< 0.1 ms',
    '1 ms',
    '1.00 s',
    '59.99 s',
    '1m 0s',
    '2m 0s',
  ])
})

test('self time counts children that ran at the same time once', () => {
  const child = (id: string, startMs: number, durationMs: number): TraceSpan => ({
    id,
    parentId: 'p',
    label: id,
    startMs,
    durationMs,
  })
  const self = (...children: TraceSpan[]) =>
    layoutTraceWaterfall([{ id: 'p', label: 'p', startMs: 0, durationMs: 100 }, ...children])
      .rows[0]?.selfDurationMs
  assert.equal(self(child('a', 0, 60), child('b', 0, 60)), 40)
  assert.equal(self(child('a', 0, 60), child('b', 10, 20), child('c', 70, 10)), 30)
  // One that outlives its parent covers only what the parent has.
  assert.equal(self(child('a', 90, 50)), 90)
})

test('a trace as deep as a runaway recursion is laid out, open and collapsed', () => {
  const deep: TraceSpan[] = Array.from({ length: 20_000 }, (_, i) => ({
    id: `s${i}`,
    parentId: i > 0 ? `s${i - 1}` : undefined,
    label: 'call',
    startMs: i,
    durationMs: 20_000 - i,
  }))
  const open = layoutTraceWaterfall(deep).rows
  assert.deepEqual([open.length, open.at(-1)?.depth], [20_000, 19_999])
  assert.equal(layoutTraceWaterfall(deep, { collapsedIds: ['s0'] }).rows.length, 1)
})

test('spans whose parents form a circle are each drawn once', () => {
  const span = (id: string, parentId: string): TraceSpan => ({
    id,
    parentId,
    label: id,
    startMs: 0,
    durationMs: 1,
  })
  const { rows } = layoutTraceWaterfall([span('a', 'b'), span('b', 'a')])
  assert.deepEqual(rows.map((row) => row.span.id).sort(), ['a', 'b'])
})

test('a status is written, not only coloured', () => {
  const html = renderToStaticMarkup(createElement(TraceWaterfall, { spans: SPANS }))
  assert.match(html, />×</)
})
