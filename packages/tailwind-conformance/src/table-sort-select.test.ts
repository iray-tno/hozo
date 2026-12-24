/** Sorting and choosing rows on React Native (#3004): names, states and the columns. */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')
// biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
type Tree = any

const { HozoSortButton, HozoCheckbox, nextTableSort, useRowSelection } =
  require('../../patterns/src/index.native.ts') as Tree
const { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } =
  require('../../semantics/src/index.native.tsx') as Tree
const h = react.createElement

// What `@hozo/ui`'s cells are, without their look.
function SortHead({ column, sort, onSortChange, children }: Tree) {
  const direction = sort?.column === column ? sort.direction : undefined
  const onPress = () => onSortChange(nextTableSort(sort, column))
  return h(
    TableHead,
    { 'aria-sort': direction },
    h(HozoSortButton, { direction, onPress }, children),
  )
}
SortHead.hozoTablePart = 'head'
const box = (props: Tree, label: string) => h(HozoCheckbox, { ...props, accessibilityLabel: label })

const data = [
  { id: 'Tea', price: 8 },
  { id: 'Mochi', price: 3 },
  { id: 'Cake', price: 5, disabled: true },
]

function Orders() {
  const [sort, setSort] = react.useState(null)
  const rows = sort
    ? [...data].sort((a, b) => (a.price - b.price) * (sort.direction === 'ascending' ? 1 : -1))
    : data
  const selection = useRowSelection({
    rows: rows.map(({ id, disabled }) => ({ value: id, disabled })),
  })
  return h(
    Table,
    null,
    h(
      TableHeader,
      null,
      h(
        TableRow,
        null,
        h(TableHead, null, box(selection.all, 'All')),
        h(SortHead, { column: 'price', sort, onSortChange: setSort }, 'Price'),
      ),
    ),
    h(
      TableBody,
      null,
      rows.map(({ id, price }) =>
        h(
          TableRow,
          { key: id },
          h(TableCell, null, box(selection.row(id), id)),
          h(TableCell, null, `$${price}`),
        ),
      ),
    ),
  )
}

function orders() {
  let tree: Tree
  renderer.act(() => {
    tree = renderer.create(h(Orders))
  })
  const hosts = (role: string) =>
    tree.root.findAll(
      (node: Tree) => typeof node.type === 'string' && node.props.accessibilityRole === role,
    )
  return {
    sort: () => renderer.act(() => hosts('button')[0].props.onPress()),
    name: () => hosts('button')[0].props.accessibilityLabel,
    press: (at: number) => renderer.act(() => hosts('checkbox')[at].props.onPress()),
    boxes: () =>
      hosts('checkbox').map(
        ({ props }: Tree) => `${props.accessibilityLabel} ${props.accessibilityState.checked}`,
      ),
    cells: () =>
      tree.root
        .findAll(
          (node: Tree) =>
            node.type === 'View' && /^Price, /.test(node.props.accessibilityLabel ?? ''),
        )
        .map((node: Tree) => node.props.accessibilityLabel),
  }
}

test("the button says the direction, and a cell's column name does not", () => {
  const table = orders()
  assert.equal(table.name(), 'Price')
  assert.deepEqual(table.cells(), ['Price, $8', 'Price, $3', 'Price, $5'])
  table.sort()
  assert.equal(table.name(), 'Price, sorted ascending')
  assert.deepEqual(table.cells(), ['Price, $3', 'Price, $5', 'Price, $8'])
  table.sort()
  assert.equal(table.name(), 'Price, sorted descending')
})

test('a choice follows its row, and a disabled row is neither chosen nor counted', () => {
  const table = orders()
  table.press(1)
  assert.deepEqual(table.boxes(), ['All mixed', 'Tea true', 'Mochi false', 'Cake false'])
  table.sort()
  assert.deepEqual(table.boxes(), ['All mixed', 'Mochi false', 'Cake false', 'Tea true'])
  table.press(0)
  assert.deepEqual(table.boxes(), ['All true', 'Mochi true', 'Cake false', 'Tea true'])
  table.press(0)
  assert.deepEqual(table.boxes(), ['All false', 'Mochi false', 'Cake false', 'Tea false'])
})

test('a press says how the table is sorted now, and a change from outside does not', () => {
  const said: string[] = []
  const original = stub.AccessibilityInfo.announceForAccessibility
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => said.push(text)
  try {
    const table = orders()
    table.sort()
    table.press(1)
    table.sort()
    assert.deepEqual(said, ['Price, sorted ascending', 'Price, sorted descending'])

    const button = (direction?: string) =>
      h(HozoSortButton, { direction, onPress: () => {} }, 'Price')
    let tree: Tree
    renderer.act(() => {
      tree = renderer.create(button('ascending'))
    })
    renderer.act(() => tree.update(button('descending')))
    assert.equal(said.length, 2)
  } finally {
    stub.AccessibilityInfo.announceForAccessibility = original
  }
})
