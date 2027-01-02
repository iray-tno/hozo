import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import {
  BarChartSchema,
  hozoChartsSchemaCatalog,
  LineChartSchema,
  PieChartSchema,
} from '@hozo/a2ui/charts/schemas'
import type { HozoMessageResolver } from '@hozo/core'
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
const pie = { title: 'Share', rows: props.rows, category: props.x, value: online }

test('a trend accepts gaps and losses; a share requires complete, nonnegative parts', () => {
  const { components } = exportCatalogJsonSchema(hozoChartsSchemaCatalog)
  assert.equal(components.LineChart.properties.component.const, 'LineChart')
  assert.equal(components.PieChart.properties.series, undefined)
  assert.equal(hozoUiSchemaCatalog.components.has('LineChart'), false)
  assert.equal(hozoUiSchemaCatalog.components.has('PieChart'), false)
  assert.ok(LineChartSchema.safeParse({ ...props, rows: data, series: [online, shop] }).success)
  assert.ok(!LineChartSchema.safeParse({ ...props, variant: 'donut' }).success)
  assert.ok(PieChartSchema.safeParse({ ...pie, rows: [data[0]] }).success)
  assert.ok(PieChartSchema.safeParse({ ...pie, variant: 'donut' }).success)
  for (const change of [
    { series: [online] },
    { x: props.x },
    { variant: 'ring' },
    { value: props.x },
    { value: { ...online, color: 'red' } },
    { rows: data },
    { rows: data, value: shop },
    { rows: Array(7).fill(data[0]) },
    { rows: Array(2).fill({ month: 'Jan', online: Number.MAX_VALUE }) },
  ])
    assert.equal(
      PieChartSchema.safeParse({ ...pie, ...change }).success,
      false,
      JSON.stringify(change),
    )
})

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
const { englishHozoMessagesFrom, hozoA2uiMessages } =
  require('@hozo/core') as typeof import('@hozo/core')

function catalog(
  native: boolean,
  say: HozoMessageResolver<keyof typeof hozoA2uiMessages> = englishHozoMessagesFrom(
    hozoA2uiMessages,
  ),
): A2uiCatalog {
  const bundle = buildSync({
    absWorkingDir: import.meta.dirname,
    entryPoints: ['@hozo/a2ui/charts'],
    write: false,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    conditions: native ? ['react-native'] : [],
    jsx: 'automatic',
    external: [
      'react',
      'react-native',
      '@hozo/core',
      '@hozo/core/generated/text-inheritance-protocol',
      '@hozo/ui',
      '@hozo/ui/markdown',
      '@hozo/svg',
      'zod',
    ],
  })
  const module = { exports: {} as { hozoChartsCatalog: A2uiCatalog } }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    (name: string) => {
      if (name === '@hozo/core')
        return {
          cx: (...parts: unknown[]) => parts.filter(Boolean).join(' '),
          View: 'View',
          Text: 'Text',
          Button: 'Button',
          Image: 'Image',
          ScrollView: 'ScrollView',
          Separator: 'Separator',
          hozoA2uiMessages,
          useHozoMessage: () => say,
        }
      if (name === '@hozo/core/generated/text-inheritance-protocol')
        return { HozoInheritedPaintContext: { Provider: 'Provider' } }
      if (name === '@hozo/ui')
        return new Proxy(
          {
            Stack: 'Stack',
            NativeSelect: 'NativeSelect',
            Table: 'Table',
            TableHeader: 'TableHeader',
            TableHead: 'TableHead',
            TableBody: 'TableBody',
            TableRow: 'TableRow',
            TableCell: 'TableCell',
          },
          {
            get: (target, key) =>
              key in target ? target[key as keyof typeof target] : String(key),
          },
        )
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

const selection = { '@path': '/picked' }
const selectable = {
  ...props,
  rowKey: 'id',
  selectionLabel: 'Choose order',
  selection,
  series: [online, shop],
}
const action = { event: { name: 'inspect', context: { choice: selection } } }
test('only bars can opt into a separate writable selection with stable row identities', () => {
  assert.ok(
    exportCatalogJsonSchema(hozoChartsSchemaCatalog).components.BarChart.properties.selection,
  )
  assert.ok(BarChartSchema.safeParse({ ...selectable, action }).success)
  assert.ok(!LineChartSchema.safeParse(selectable).success)
  assert.ok(!PieChartSchema.safeParse({ ...pie, selection }).success)
  for (const invalid of [
    { ...props, action },
    { ...props, selection },
    { ...selectable, rowKey: undefined },
    { ...selectable, selectionLabel: undefined },
    ...['/metrics', path, `${path}/0`, 'relative'].map((target) => ({
      ...selectable,
      selection: { '@path': target },
    })),
    ...[data, data.map((row) => ({ ...row, id: 'same' })), [{ ...data[0], id: ' ' }]].map(
      (rows) => ({ ...selectable, rows }),
    ),
  ]) {
    assert.equal(BarChartSchema.safeParse(invalid).success, false)
  }
})

for (const native of [false, true]) {
  test(`${native ? 'Native' : 'Web'}: bar choices follow IDs and only explicit commits dispatch`, async (t) => {
    const charts = catalog(native)
    const actions: unknown[] = []
    const store = createA2uiStore({
      catalogs: [charts],
      onAction: ({ action: { name, sourceComponentId, surfaceId, context } }) =>
        actions.push({ name, sourceComponentId, surfaceId, context }),
    })
    const jan = { ...data[0], id: 'one', online: 0 }
    const feb = { ...data[1], id: 'two' }
    const surfaceId = 'sales'
    for (const id of [surfaceId, 'other']) {
      assert.deepEqual(
        store.processMessage({
          version: '1.0',
          createSurface: {
            surfaceId: id,
            catalogId: charts.id,
            components: [
              { id: 'root', component: 'Column', children: ['a', 'b'] },
              { id: 'a', component: 'BarChart', ...selectable, action },
              { id: 'b', component: 'BarChart', ...selectable, selection: { '@path': '/local' } },
            ],
            dataModel: { metrics: { monthly: [jan, feb] } },
          },
        }),
        [],
      )
    }
    let tree!: ReactTestRenderer
    await act(() => {
      tree = create(createElement(A2uiSurface, { store, surfaceId }))
    })
    t.after(() => act(() => tree.unmount()))
    const controls = () => tree.root.findAllByType('NativeSelect').map((n) => n.props)
    const cells = () => tree.root.findAllByType('TableCell').map((n) => n.children.join(''))
    const update = (value: unknown, at = path) =>
      act(async () => {
        assert.deepEqual(
          store.processMessage({ version: '1.0', updateDataModel: { surfaceId, path: at, value } }),
          [],
        )
      })
    const pick = (i: number, value: string) =>
      act(async () => {
        controls()[i].onValueChange(value)
      })
    const options = controls()[0].options
    assert.equal(options.length, 3)
    await act(() => {
      const target = tree.root.findAllByProps(
        native ? { accessibilityRole: 'adjustable' } : { 'aria-roledescription': 'chart' },
      )[0].props
      if (native) target.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } })
      else target.onKeyDown({ key: 'ArrowRight', preventDefault() {} })
    })
    await pick(0, 'invalid')
    assert.deepEqual(cells(), [])
    await pick(1, options[0].value)
    assert.deepEqual(cells(), ['Jan', '0'])
    assert.deepEqual(actions, [])
    await pick(0, options[2].value)
    await pick(0, options[2].value)
    assert.deepEqual(cells(), ['Feb', '-2', 'Jan', '0'])
    assert.deepEqual(actions, [
      { name: 'inspect', sourceComponentId: 'a', surfaceId, context: { choice: ['two', 'shop'] } },
    ])
    assert.deepEqual(store.getSurface('other')?.dataModel, { metrics: { monthly: [jan, feb] } })
    await update([{ ...feb, shop: 7 }, jan])
    assert.deepEqual(cells(), ['Feb', '7', 'Jan', '0'])
    await update([jan])
    assert.deepEqual(cells(), ['Jan', '0'])
    await update(['one', 'unknown'], '/picked')
    assert.deepEqual(cells(), ['Jan', '0'])
    await update(['one', 'shop'], '/picked')
    assert.deepEqual(cells(), ['Jan', '12', 'Jan', '0'])
    await update([jan, jan])
    assert.equal(controls().length, 0)
    assert.equal(actions.length, 1)
  })
  test(`${native ? 'Native' : 'Web'}: shares validate each update without losing the trend`, async (t) => {
    const charts = catalog(native)
    const store = createA2uiStore({ catalogs: [charts] })
    const surfaceId = 'mixed'
    assert.deepEqual(
      store.processMessage({
        version: '1.0',
        createSurface: {
          surfaceId,
          catalogId: charts.id,
          components: [
            { id: 'root', component: 'Column', children: ['trend', 'whole', 'ring'] },
            { id: 'trend', component: 'LineChart', ...props },
            { id: 'whole', component: 'PieChart', ...pie },
            { id: 'ring', component: 'PieChart', ...pie, variant: 'donut', title: 'Ring' },
          ],
        },
      }),
      [],
    )
    let tree!: ReactTestRenderer
    await act(async () => {
      tree = create(createElement(A2uiSurface, { store, surfaceId }))
    })
    t.after(() => act(() => tree.unmount()))
    const update = (amounts: (number | null)[]) =>
      act(async () => {
        const value = amounts.map((amount, i) => ({ month: String(i + 1), online: amount }))
        assert.deepEqual(
          store.processMessage({ version: '1.0', updateDataModel: { surfaceId, path, value } }),
          [],
        )
      })
    const cells = () =>
      tree.root.findAllByType(native ? 'Text' : 'td').map((c) => c.children.join(''))
    const statuses = (status: string) =>
      tree.root.findAllByType('Text').filter((n) => n.children.join('') === status).length
    for (const amounts of [[1, -2], [null, 1], Array(7).fill(1)]) {
      await update(amounts)
      assert.equal(statuses('Invalid chart data'), 2)
      assert.ok(cells().includes('1'))
    }
    await update([0, 0])
    assert.equal(statuses('No positive values'), 2)
    await update([3, 0, 1])
    assert.equal(cells().filter((v) => v === '3 (75%)').length, 2)
    assert.equal(cells().filter((v) => v === '0').length, 3)
  })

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
        components: [{ id: 'root', component: 'Column', children: ['a', 'b'] }, first, second],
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

test('what is said in place of a chart or a table comes from the project’s translation', async (t) => {
  const charts = catalog(false, (key, _params, explicit) => explicit ?? `[${key}]`)
  const store = createA2uiStore({ catalogs: [charts] })
  const surfaceId = 'words'
  const columns = [{ key: 'month', label: 'Month' }]
  const send = (message: object) =>
    assert.deepEqual(store.processMessage({ version: '1.0', ...message }), [])
  send({
    createSurface: {
      surfaceId,
      catalogId: charts.id,
      components: [
        { id: 'root', component: 'Column', children: ['chart', 'whole', 'table', 'own'] },
        { id: 'chart', component: 'BarChart', ...props },
        { id: 'whole', component: 'PieChart', ...pie },
        { id: 'table', component: 'Table', columns, rows: { path } },
        { id: 'own', component: 'Table', columns, rows: { path }, emptyMessage: 'Mine' },
      ],
    },
  })
  let tree!: ReactTestRenderer
  await act(() => {
    tree = create(createElement(A2uiSurface, { store, surfaceId }))
  })
  t.after(() => act(() => tree.unmount()))
  const said = async (rows?: unknown) => {
    if (rows !== undefined)
      await act(async () => send({ updateDataModel: { surfaceId, path, value: rows } }))
    const text = tree.root.findAllByType('Text').map((n) => n.children.join(''))
    return text
      .filter((line) => /^\[|^Mine$/.test(line))
      .map((line) => line.replace('hozo.a2ui.', ''))
  }
  assert.deepEqual(await said(), ['[waiting]', '[waiting]', '[waiting]', '[waiting]'])
  assert.deepEqual(await said([]), ['[noData]', '[noData]', '[noRows]', 'Mine'])
  assert.deepEqual((await said('x')).slice(0, 3), [
    '[invalidChart]',
    '[invalidChart]',
    '[invalidTable]',
  ])
})
