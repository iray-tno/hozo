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
