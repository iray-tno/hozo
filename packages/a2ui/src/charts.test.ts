import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { BarChartSchema, hozoChartsSchemaCatalog } from '@hozo/a2ui/charts/schemas'
import { buildSync } from 'esbuild'
import { act, createElement } from 'react'
import { create, type ReactTestRenderer } from 'react-test-renderer'
import { type A2uiCatalog, A2uiSurface, createA2uiStore } from '../dist/index.js'
import { exportCatalogJsonSchema, hozoUiSchemaCatalog } from '../dist/schemas.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const require = createRequire(import.meta.url)
const online = { key: 'online', label: 'Online' }
const shop = { key: 'shop', label: 'Shop' }
const path = '/metrics/monthly'
const props = {
  title: 'Orders',
  rows: { '@path': path },
  x: { key: 'month', label: 'Month' },
  series: [online],
}
const data = [
  { month: 'Jan', online: 10, shop: 12 },
  { month: 'Feb', online: null, shop: -2 },
]

test('BarChart is opt-in, exports its binding, and rejects misleading inline data', () => {
  assert.equal(hozoUiSchemaCatalog.components.has('BarChart'), false)
  const schema = exportCatalogJsonSchema(hozoChartsSchemaCatalog)
  const bar = schema.components.BarChart
  assert.deepEqual(bar.properties.rows.anyOf[0], { $ref: '#/$defs/DataBinding' })
  assert.equal(bar.additionalProperties, false)
  assert.equal(BarChartSchema.safeParse(props).success, true)
  assert.equal(
    BarChartSchema.safeParse({ ...props, rows: data, series: [online, shop] }).success,
    true,
  )
  for (const change of [
    { title: ' ' },
    { className: 'hidden' },
    { series: [{ ...online, color: 'red' }] },
    { series: [online, online] },
    { series: [] },
    { series: [props.x] },
    { rows: Array(51).fill(data[0]) },
    { rows: [{ month: 'Jan' }] },
    { rows: [{ month: 'Jan', online: '2' }] },
    { rows: [{ month: 'Jan', online: 1, '@call': 'or' }] },
    { rows: [{ month: ' ', online: 2 }] },
    { rows: [{ month: 'Jan', online: Infinity }] },
  ])
    assert.equal(
      BarChartSchema.safeParse({ ...props, ...change }).success,
      false,
      JSON.stringify(change),
    )
})

// Exercise the public catalog and the real chart, box and table before
// measurement. Only the surrounding UI and device services are stand-ins.
function catalog(native: boolean): A2uiCatalog {
  const bundle = buildSync({
    absWorkingDir: import.meta.dirname,
    entryPoints: ['@hozo/a2ui/charts'],
    write: false,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    conditions: native ? ['react-native'] : [],
    jsx: 'automatic',
    external: ['react', 'react-native', '@hozo/core', '@hozo/ui', '@hozo/svg', 'zod'],
  })
  const module = { exports: {} as { hozoChartsCatalog: A2uiCatalog } }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    (name: string) => {
      if (name === '@hozo/core') return { View: 'View', Text: 'Text' }
      if (name === '@hozo/ui') return { Stack: 'Stack' }
      if (name === '@hozo/ui/markdown' || name === '@hozo/svg') return {}
      if (name === 'react-native')
        return {
          View: 'View',
          Text: 'Text',
          Platform: { OS: 'ios' },
          StyleSheet: { flatten: (s: unknown) => s },
          useColorScheme: () => 'light',
          AccessibilityInfo: {
            isScreenReaderEnabled: async () => true,
            isReduceMotionEnabled: async () => true,
            addEventListener: () => ({ remove() {} }),
          },
        }
      return require(name)
    },
    module,
    module.exports,
  )
  return module.exports.hozoChartsCatalog
}

for (const native of [false, true]) {
  test(`${native ? 'Native' : 'Web'}: two charts share rows, not selection or validation`, async (t) => {
    const charts = catalog(native)
    assert.equal(charts.id, hozoChartsSchemaCatalog.id)
    const store = createA2uiStore({ catalogs: [charts] })
    const first = { id: 'a', component: 'BarChart', ...props }
    const second = { ...first, id: 'b', title: 'Retail', series: [shop] }
    const surfaceId = 'sales'
    const send = (message: object) =>
      assert.deepEqual(store.processMessage({ version: '1.0', ...message }), [])
    send({
      createSurface: {
        surfaceId,
        catalogId: charts.id,
        components: [{ id: 'root', component: 'Stack', children: ['a', 'b'] }, first, second],
      },
    })
    let tree!: ReactTestRenderer
    await act(() => {
      tree = create(createElement(A2uiSurface, { store, surfaceId }))
    })
    t.after(() => act(() => tree.unmount()))
    const setRows = (value: unknown) =>
      act(async () => send({ updateDataModel: { surfaceId, path, value } }))
    const boxes = () =>
      tree.root.findAllByProps(
        native ? { accessibilityRole: 'adjustable' } : { 'aria-roledescription': 'chart' },
      )
    const names = () =>
      boxes().map((b) => (native ? b.props.accessibilityLabel : b.props['aria-label']))
    const read = () =>
      native
        ? boxes().map((b) => b.props.accessibilityValue?.text ?? '')
        : tree.root.findAllByProps({ 'aria-live': 'polite' }).map((l) => l.children.join(''))
    const tables = () =>
      tree.root
        .findAllByType(native ? 'View' : 'table')
        .filter((n) => !native || (n.props.accessibilityLabel && !n.props.accessible))
        .map((n) => n.findAllByType(native ? 'Text' : 'td').map((c) => c.children.join('')))
    assert.match(JSON.stringify(tree.toJSON()), /Waiting for data/)
    await setRows([])
    assert.match(JSON.stringify(tree.toJSON()), /No data/)
    await setRows(data)
    assert.deepEqual(names(), ['Orders', 'Retail'])
    assert.deepEqual(
      tables(),
      native
        ? [
            ['Month', 'Online', 'Jan', '10', 'Feb', 'No value'],
            ['Month', 'Shop', 'Jan', '12', 'Feb', '-2'],
          ]
        : [
            ['10', 'No value'],
            ['12', '-2'],
          ],
    )
    await act(() => {
      const target = boxes()[1].props
      if (native) target.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } })
      else target.onKeyDown({ key: 'ArrowRight', preventDefault() {} })
    })
    assert.deepEqual(read(), ['', 'Jan. Shop: 12.'])
    await setRows([{ month: 'Mar', online: 25, shop: 35 }])
    assert.deepEqual(read(), ['', 'Mar. Shop: 35.'])
    assert.deepEqual(
      tables().map((t) => t.at(-1)),
      ['25', '35'],
    )
    await act(() =>
      send({ updateComponents: { surfaceId, components: [{ ...first, title: 'Web orders' }] } }),
    )
    assert.deepEqual(names(), ['Web orders', 'Retail'])
    await setRows([{ month: 'Mar', online: '25', shop: 35 }])
    assert.match(JSON.stringify(tree.toJSON()), /Invalid chart data/)
    assert.deepEqual(names(), ['Retail'])
    await setRows(data)
    assert.deepEqual(names(), ['Web orders', 'Retail'])
    await setRows(Array(51).fill(data[0]))
    assert.deepEqual(names(), [])
    await act(async () =>
      send({
        updateComponents: {
          surfaceId,
          components: [{ ...first, rows: data, series: [online, shop] }],
        },
      }),
    )
    assert.deepEqual(names(), ['Orders'])
    assert.equal(tables()[0].at(-1), '-2')
  })
}
