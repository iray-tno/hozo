/**
 * WindowedTable (#3024): `Table`'s look on `@hozo/patterns`' table for many
 * rows. What is checked is the look on each part, and that sorting and
 * choosing reach the application as they do from `Table`.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { useRowSelection, WindowedTable, type WindowedTableProps } from './index.ts'

type Order = { id: string; item: string; total: number }
const orders: Order[] = [
  { id: 'a', item: 'Tea', total: 4 },
  { id: 'b', item: 'Cake', total: 6 },
]
const props: WindowedTableProps<Order, 'item' | 'total'> = {
  data: orders,
  getRowKey: (row) => row.id,
  maxHeight: 400,
  accessibilityLabel: 'Orders',
  columns: [
    { key: 'item', header: 'Item', width: 160, getText: (row) => row.item },
    {
      key: 'total',
      header: 'Total',
      width: 100,
      align: 'end',
      sortable: true,
      getText: (row) => `$${row.total}`,
    },
  ],
}
const html = (extra: Partial<typeof props> = {}) =>
  renderToStaticMarkup(h(WindowedTable<Order, 'item' | 'total'>, { ...props, ...extra }))
const count = (source: string, pattern: RegExp) => [...source.matchAll(pattern)].length

test('it is a table with a name, and header and cells share an edge', () => {
  const result = html()
  assert.match(result, /<table aria-label="Orders" style="width:260px/)
  assert.equal(count(result, /<th /g), 2)
  assert.equal(count(result, /<td /g), 4)
  assert.equal(count(result, /height:40px;box-sizing:border-box;overflow:hidden/g), 5)
  // Every cell's box, and not the sorting header's, which is a button.
  assert.equal(count(result, /class="[^"]*\btext-end\b[^"]*"/g), 2)
  assert.equal(count(result, /class="[^"]*\btext-start\b[^"]*"/g), 3)
  assert.equal(count(result, /<button/g), 1)
  assert.doesNotMatch(result, /aria-sort/)
})

test('the sorted column says so, and no other', () => {
  const result = html({ sort: { column: 'total', direction: 'descending' } })
  assert.equal(count(result, /aria-sort/g), 1)
  assert.match(result, /<th [^>]*aria-sort="descending"[^>]*>.*?<button[^>]*>Total</)
})

test('a selection adds a first column of named boxes', () => {
  function Orders() {
    const chosen = useRowSelection({
      rows: orders.map(({ id }) => ({ value: id })),
      defaultValue: ['b'],
    })
    return h(WindowedTable<Order, 'item' | 'total'>, {
      ...props,
      selection: { ...chosen, label: 'Select all orders', getRowLabel: (row) => row.item },
    })
  }
  const result = renderToStaticMarkup(h(Orders))
  const boxes = [...result.matchAll(/<button[^>]*role="checkbox"[^>]*>/g)].map(([tag]) => [
    /aria-label="([^"]*)"/.exec(tag)?.[1],
    /aria-checked="([^"]*)"/.exec(tag)?.[1],
  ])
  assert.deepEqual(boxes, [
    ['Select all orders', 'mixed'],
    ['Tea', 'false'],
    ['Cake', 'true'],
  ])
  assert.match(result, /<table aria-label="Orders" style="width:300px/)
})
