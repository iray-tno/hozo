// Keep the original #2653 control even though Text can now bind a number:
// both arms see the same numeric field and preformatted row caption.
import assert from 'node:assert/strict'
import { HOZO_A2UI_CHARTS_CATALOG_ID } from '@hozo/a2ui/charts/schemas'
import { SURFACE_ID as surfaceId } from '../src/fixtures.ts'

const cases = [
  ['BarChart', 'Orders by city', 'compare cities', ['Osaka', 'Kobe', 'Kyoto']],
  ['LineChart', 'Monthly orders', 'show the trend over time', ['Jan', 'Feb', 'Mar']],
  [
    'PieChart',
    'Order share',
    'show each channel as a share of the whole',
    ['Store', 'Phone', 'Web'],
  ],
]

function rows(labels, amounts) {
  return labels.map((name, i) => ({ name, orders: amounts[i], caption: `${name}: ${amounts[i]}` }))
}

export const chartTasks = cases.flatMap(([kind, title, goal, labels]) => {
  const initial = rows(labels, [20, 50, 30])
  const changed = rows(labels.slice(1), [75, 25])
  const before = [
    {
      version: '1.0',
      createSurface: {
        surfaceId,
        catalogId: HOZO_A2UI_CHARTS_CATALOG_ID,
        components: [{ id: 'root', component: 'Text', text: 'Loading' }],
        dataModel: { rows: initial },
      },
    },
  ]
  const update = { version: '1.0', updateDataModel: { surfaceId, path: '/rows', value: changed } }
  return ['chart', 'text'].map((arm) => {
    const chart = arm === 'chart'
    const instruction = chart
      ? `Use one chart as root to ${goal}. Plot orders by name.`
      : 'Use only Column and Text. Show the title and each caption in order, one per row.'
    return {
      id: `${kind}-${arm}`,
      arm,
      kind,
      title,
      before,
      update,
      events: 'none',
      ask: `Send one updateComponents to replace root. Use the exact title "${title}". Bind to /rows; its length and values can change. ${instruction}`,
      async check({ page }, messages) {
        assert.ok(Array.isArray(messages) && messages.length === 1, 'expected one message')
        const components = messages[0]?.updateComponents?.components
        const root = components?.find((c) => c.id === 'root')
        assert.equal(
          root?.component,
          chart ? kind : 'Column',
          `wrong root kind: ${root?.component}`,
        )
        if (chart) {
          assert.equal(root.rows?.['@path'], '/rows', 'expected a binding to /rows')
          assert.equal((root.x ?? root.category)?.key, 'name', 'wrong category')
          const values = root.series ?? [root.value]
          assert.deepEqual(
            values.map((v) => v.key),
            ['orders'],
            'wrong measure',
          )
        } else {
          assert.ok(
            components.every((c) => ['Text', 'Column'].includes(c.component)),
            'not text only',
          )
        }

        for (const expected of [initial, changed]) {
          if (expected === changed) {
            const errors = await page.evaluate((msg) => window.__a2uiSpike.send([msg]), update)
            assert.deepEqual(errors, [])
          }
          if (chart) {
            await page.getByRole('group', { name: title, exact: true }).locator('svg').waitFor()
            const table = page.getByRole('table', { name: title })
            const expectedCells = expected.map(({ name, orders }) => [
              name,
              // Both sets of rows deliberately total 100.
              kind === 'PieChart' ? `${orders} (${orders}%)` : String(orders),
            ])
            await table
              .getByText(expectedCells[0][1], { exact: true })
              .waitFor({ state: 'attached' })
            const cells = await table
              .locator('tbody tr')
              .evaluateAll((trs) =>
                trs.map((tr) => Array.from(tr.cells, (cell) => cell.textContent)),
              )
            assert.deepEqual(cells, expectedCells, 'wrong chart data')
          } else {
            await page.getByText(expected[0].caption, { exact: true }).waitFor()
            const text = await page.locator('body').innerText()
            assert.equal(
              text.replace(/\s+/g, ''),
              [title, ...expected.map((r) => r.caption)].join('').replace(/\s+/g, ''),
              'wrong text rows',
            )
          }
        }
      },
    }
  })
})
