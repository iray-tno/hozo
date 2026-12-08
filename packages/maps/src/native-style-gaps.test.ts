import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  describeNativeStyleGap,
  findNativeStyleGaps,
  type NativeStyleSupport,
  nativeStyleSupport,
} from './native-style-gaps.js'

// Compiled to `.test-build/`, one directory below the package like `src/`.
const generator = new URL('../scripts/generate-native-style-support.mjs', import.meta.url)

test('the committed table matches the installed style spec and binding', async () => {
  const { OUTPUT, readInputs, render } = await import(generator.href)
  assert.equal(
    readFileSync(OUTPUT, 'utf8'),
    render(readInputs()),
    'run `pnpm --filter @hozo/maps generate:native-style-support` and commit the result',
  )
})

test('the table names the engines it describes', () => {
  assert.match(nativeStyleSupport.android, /^\d+\.\d+\.\d+$/)
  assert.match(nativeStyleSupport.ios, /^\d+\.\d+\.\d+$/)
  assert.match(nativeStyleSupport.binding, /^11\./)
})

const support: NativeStyleSupport = {
  styleSpec: '27.1.0',
  binding: '11.5.2',
  android: '13.6.1',
  ios: '6.31.0',
  properties: {
    'symbol.layout.text-overlap': {
      basic: { android: 'https://example.test/251', ios: 'https://example.test/251' },
    },
    'line.paint.line-dasharray': { dataDriven: { android: null, ios: null } },
  },
  expressions: { 'feature-state': { android: 'https://example.test/fs' } },
}

test('a property Native does not draw is reported, one it draws is not', () => {
  const gaps = findNativeStyleGaps(
    { type: 'symbol', layout: { 'text-overlap': 'always', 'text-field': ['get', 'name'] } },
    support,
  )
  assert.deepEqual(
    gaps.map((gap) => [gap.key, gap.kind]),
    [['symbol.layout.text-overlap', 'basic']],
  )
})

test('a data-driven gap is reported only when the value reads the feature', () => {
  const constant = findNativeStyleGaps(
    { type: 'line', paint: { 'line-dasharray': [2, 1] } },
    support,
  )
  assert.deepEqual(constant, [])

  const byZoom = findNativeStyleGaps(
    {
      type: 'line',
      paint: { 'line-dasharray': ['step', ['zoom'], ['literal', [2, 1]], 12, ['literal', [1, 1]]] },
    },
    support,
  )
  assert.deepEqual(byZoom, [])

  const byFeature = findNativeStyleGaps(
    { type: 'line', paint: { 'line-dasharray': ['get', 'dash'] } },
    support,
  )
  assert.deepEqual(
    byFeature.map((gap) => [gap.key, gap.kind]),
    [['line.paint.line-dasharray', 'data-driven']],
  )
})

test('an expression Native does not evaluate is reported wherever it appears', () => {
  const inPaint = findNativeStyleGaps(
    {
      type: 'circle',
      paint: {
        'circle-color': ['case', ['boolean', ['feature-state', 'hover'], false], 'red', 'blue'],
      },
    },
    support,
  )
  assert.deepEqual(
    inPaint.map((gap) => gap.key),
    ['expression:feature-state'],
  )

  const inFilter = findNativeStyleGaps(
    { type: 'circle', filter: ['==', ['feature-state', 'hidden'], false] },
    support,
  )
  assert.deepEqual(
    inFilter.map((gap) => gap.key),
    ['expression:feature-state'],
  )
})

test('the warning names the property, the engine and where upstream tracks it', () => {
  const [gap] = findNativeStyleGaps(
    { type: 'symbol', layout: { 'text-overlap': 'always' } },
    support,
  )
  assert.ok(gap)
  assert.equal(
    describeNativeStyleGap('labels', gap, support),
    'Layer "labels": `text-overlap` draws on Web but not on MapLibre Native Android 13.6.1 (https://example.test/251) and MapLibre Native iOS 6.31.0 (https://example.test/251), so the Native map ignores it.',
  )
})

test('a gap on one platform names only that platform', () => {
  const [gap] = findNativeStyleGaps(
    { type: 'circle', paint: { 'circle-opacity': ['feature-state', 'o'] } },
    support,
  )
  assert.ok(gap)
  assert.equal(
    describeNativeStyleGap('dots', gap, support),
    'Layer "dots": the `feature-state` expression draws on Web but not on MapLibre Native Android 13.6.1 (https://example.test/fs), so the Native map ignores it.',
  )
})
