// The RN host is a stub: this proves the component's contract with FlatList,
// not FlatList's own recycling or the device's accessibility announcements.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { loadNativeModule } from './native-render.ts'

const require = createRequire(import.meta.url)
const { createElement, cloneElement, Fragment, useEffect } = require('react')
const renderer = require('react-test-renderer')
const { WindowedTable } = require('@hozo/patterns')
const stub = require('react-native')

const data = Array.from({ length: 1000 }, (_, index) => ({
  id: `row-${index}`,
  text: `Value ${index}`,
}))
const getRowKey = (row: (typeof data)[number]) => row.id
const formatted: string[] = []
const decorated: string[] = []
let mounts = 0
function Decoration({ text }: { text: string }) {
  useEffect(() => {
    mounts++
  }, [])
  return createElement(stub.Text, null, text)
}
const columns = [
  { key: 'id', header: 'ID', width: 64, getText: getRowKey },
  {
    key: 'text',
    header: 'Value',
    width: 96,
    getText: (row: (typeof data)[number]) => {
      formatted.push(row.id)
      return row.text
    },
    renderCell: (text: string, row: (typeof data)[number]) => {
      decorated.push(row.id)
      return createElement(Decoration, { text })
    },
  },
]

test('Native leaves cell work to the list and retains exact geometry, labels and absolute positions', (t) => {
  const platform = { OS: stub.Platform.OS, constants: stub.Platform.constants }
  t.after(() => {
    Object.assign(stub.Platform, platform)
  })
  stub.Platform.OS = 'android'
  stub.Platform.constants = { reactNativeVersion: { major: 0, minor: 89, patch: 0 } }
  formatted.length = 0
  decorated.length = 0
  mounts = 0
  const props = {
    data,
    columns,
    getRowKey,
    rowHeight: 32,
    maxHeight: 240,
    accessibilityLabel: 'Orders',
  }
  let root: ReturnType<typeof renderer.create>
  let slice: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(createElement(WindowedTable, props))
  })
  const list = () => root.root.findByType('FlatList').props
  assert.deepEqual(formatted, [], 'constructing the list must not format offscreen values')
  assert.deepEqual(decorated, [], 'constructing the list must not render offscreen decoration')
  // On a React Native that accepts it, so absent is this component's doing:
  // the list's one column is not the table's shape, and the table's cells
  // carry no `itemIndex`, which the prop's reader crashes without (#525).
  assert.equal(list().accessibilityCollection, undefined)
  // The scroll area around the list gives the shape instead, the header row
  // counted, and the name TalkBack says it with. Only there: named as well,
  // the list is one more stop that says the same word.
  assert.equal(list().accessibilityLabel, undefined)
  const shape = root.root.findByType('ScrollView').props
  assert.equal(shape.accessibilityLabel, 'Orders')
  assert.deepEqual(shape.accessibilityCollection, {
    itemCount: 2002,
    rowCount: 1001,
    columnCount: 2,
    hierarchical: false,
  })
  assert.equal(list().initialNumToRender, 8)
  assert.equal(list().windowSize, 3)
  assert.equal(list().removeClippedSubviews, false)
  assert.deepEqual(list().getItemLayout(data, 999), { length: 32, offset: 32000, index: 999 })
  assert.equal(list().keyExtractor(data[999], 999), 'row-999')
  const scroll = root.root.findByType('ScrollView')
  assert.equal(scroll.props.horizontal, true)
  assert.deepEqual(scroll.props.contentContainerStyle, { width: 160, height: 240 })

  const window = (indices: number[]) =>
    createElement(
      Fragment,
      null,
      list().ListHeaderComponent,
      ...indices.map((index) =>
        cloneElement(list().renderItem({ item: list().data[index], index }), {
          key: list().keyExtractor(list().data[index], index),
        }),
      ),
    )
  renderer.act(() => {
    slice = renderer.create(window([0, 1]))
  })
  assert.deepEqual(formatted, ['row-0', 'row-1'])
  assert.deepEqual(decorated, formatted)
  const cells = () =>
    slice.root.findAll(
      (node: { type: string; props: Record<string, unknown> }) =>
        node.type === 'View' && node.props.accessible === true,
    )
  assert.deepEqual(
    cells().map(
      (cell: { props: Record<string, unknown> }) => stub.StyleSheet.flatten(cell.props.style).width,
    ),
    [64, 96, 64, 96, 64, 96],
  )
  assert.deepEqual(
    cells().map((cell: { props: Record<string, unknown> }) => cell.props.accessibilityLabel),
    // TalkBack says the column itself here, from the header cell.
    ['ID', 'Value', 'row-0', 'Value 0', 'row-1', 'Value 1'],
  )
  assert.deepEqual(cells()[2].findByType('Text').children, ['row-0'])
  assert.deepEqual(cells()[5].props.accessibilityCollectionItem, {
    rowIndex: 2,
    columnIndex: 1,
    rowSpan: 1,
    columnSpan: 1,
    heading: false,
  })
  assert.equal(cells()[1].props.accessibilityCollectionItem.heading, true)
  assert.equal(
    slice.root.findAll(
      (node: { props: Record<string, unknown> | null }) =>
        typeof node.props?.onLayout === 'function',
    ).length,
    0,
    'declared widths need no natural-width probes',
  )

  renderer.act(() => {
    slice.update(window([999]))
  })
  assert.equal(cells()[3].props.accessibilityLabel, 'Value 999')
  assert.equal(cells()[3].props.accessibilityCollectionItem.rowIndex, 1000)
  renderer.act(() => {
    slice.update(window([0, 1]))
  })
  assert.equal(cells()[3].props.accessibilityLabel, 'Value 0')
  const before = mounts
  const reordered = [data[1], data[0], ...data.slice(2)]
  renderer.act(() => {
    root.update(createElement(WindowedTable, { ...props, data: reordered }))
  })
  renderer.act(() => {
    slice.update(window([0, 1]))
  })
  assert.equal(mounts, before, 'reordering preserves the keyed row and decoration owners')
  assert.equal(cells()[3].props.accessibilityLabel, 'Value 1')
  assert.equal(cells()[3].props.accessibilityCollectionItem.rowIndex, 1)
  assert.equal(cells()[5].props.accessibilityCollectionItem.rowIndex, 2)

  const appended = [...reordered, { id: 'row-1000', text: 'Appended value' }]
  renderer.act(() => {
    root.update(createElement(WindowedTable, { ...props, data: appended }))
  })
  renderer.act(() => {
    slice.update(window([1000]))
  })
  assert.equal(list().keyExtractor(appended[1000], 1000), 'row-1000')
  assert.equal(cells()[3].props.accessibilityLabel, 'Appended value')
  assert.equal(cells()[3].props.accessibilityCollectionItem.rowIndex, 1001)

  const reversedColumns = [...columns].reverse()
  renderer.act(() => {
    root.update(
      createElement(WindowedTable, { ...props, data: appended, columns: reversedColumns }),
    )
  })
  renderer.act(() => {
    slice.update(window([1000]))
  })
  assert.deepEqual(
    cells().map((cell: { props: Record<string, unknown> }) => cell.props.style.width),
    [96, 64, 96, 64],
  )
  assert.equal(cells()[2].props.accessibilityLabel, 'Appended value')
  assert.equal(cells()[2].props.accessibilityCollectionItem.columnIndex, 0)

  let wrapper: ReturnType<typeof renderer.create>
  renderer.act(() => {
    wrapper = renderer.create(
      createElement(list().CellRendererComponent, {
        index: 10,
        item: data[10],
        cellKey: 'row-10',
        style: { height: 32 },
        onLayout: () => {},
        onFocusCapture: () => {},
        children: createElement('Text', null, 'row'),
      }),
    )
  })
  assert.equal(
    wrapper.toJSON().props.accessibilityCollectionItem,
    undefined,
    'the row wrapper must not add a conflicting 1D position',
  )
  assert.equal(typeof wrapper.toJSON().props.onLayout, 'function')
  assert.equal(typeof wrapper.toJSON().props.onFocusCapture, 'function')
  renderer.act(() => {
    wrapper.unmount()
    slice.unmount()
    root.unmount()
  })
})

test('the compiled core facade keeps the Native implementation and iOS full-value labels', (t) => {
  const platform = stub.Platform.OS
  t.after(() => {
    stub.Platform.OS = platform
  })
  stub.Platform.OS = 'ios'
  const { C } = loadNativeModule(`
    import { View, WindowedTable } from '@hozo/core'
    export function C(props) { return <View><WindowedTable {...props} /></View> }
  `)
  let root: ReturnType<typeof renderer.create>
  let slice: ReturnType<typeof renderer.create>
  const props = {
    data: [data[0]],
    columns: [columns[0], { ...columns[1], renderCell: () => 'Decorated string' }],
    getRowKey,
    rowHeight: 64,
    maxHeight: 256,
    accessibilityLabel: 'Orders',
  }
  renderer.act(() => {
    root = renderer.create(createElement(C, props))
  })
  const list = root.root.findByType('FlatList').props
  assert.equal(list.style.height, 128, 'the header is included in the viewport height')
  renderer.act(() => {
    slice = renderer.create(list.renderItem({ item: data[0], index: 0 }))
  })
  const cells = slice.root.findAll(
    (node: { type: string; props: Record<string, unknown> }) =>
      node.type === 'View' && node.props.accessible === true,
  )
  assert.deepEqual(
    cells.map((cell: { props: Record<string, unknown> }) => cell.props.accessibilityLabel),
    ['ID, row-0', 'Value, Value 0'],
  )
  for (const cell of cells) {
    assert.equal(cell.props.style.height, 64)
    assert.equal(cell.props.accessibilityCollectionItem, undefined)
  }
  assert.deepEqual(cells[1].findByType('Text').children, ['Decorated string'])
  assert.equal(list.accessibilityCollection, undefined)
  renderer.act(() => {
    slice.unmount()
    root.unmount()
  })
})

test('Native decoration arrays and fragments normalize text without inspecting custom components', () => {
  let root: ReturnType<typeof renderer.create>
  let slice: ReturnType<typeof renderer.create>
  const props = {
    data: [data[0]],
    getRowKey,
    rowHeight: 64,
    maxHeight: 128,
    accessibilityLabel: 'Decorations',
    columns: [
      {
        ...columns[0],
        renderCell: () => ['literal ', createElement(Fragment, { key: 'fragment' }, 'fragment'), 0],
      },
    ],
  }
  renderer.act(() => {
    root = renderer.create(createElement(WindowedTable, props))
  })
  const list = root.root.findByType('FlatList').props
  renderer.act(() => {
    slice = renderer.create(list.renderItem({ item: data[0], index: 0 }))
  })
  assert.deepEqual(
    slice.root.findAllByType('Text').map((node: { children: string[] }) => node.children),
    [['literal '], ['fragment'], ['0']],
  )
  assert.equal(slice.root.findByProps({ accessible: true }).props.accessibilityLabel, 'ID, row-0')
  renderer.act(() => {
    slice.unmount()
    root.unmount()
  })
})

test('on Native a control in a header or a cell is reached itself, in a row of its own', (t) => {
  const platform = { OS: stub.Platform.OS, constants: stub.Platform.constants }
  t.after(() => {
    Object.assign(stub.Platform, platform)
  })
  stub.Platform.OS = 'android'
  const control = (name: string) =>
    createElement(stub.Pressable, { accessibilityRole: 'button', accessibilityLabel: name })
  let root: ReturnType<typeof renderer.create>
  let slice: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(
      createElement(WindowedTable, {
        data,
        columns: [
          {
            ...columns[0],
            header: 'Select all',
            renderHeader: control,
            renderControl: control,
          },
          columns[1],
        ],
        getRowKey,
        rowHeight: 32,
        maxHeight: 240,
        accessibilityLabel: 'Orders',
      }),
    )
  })
  const list = root.root.findByType('FlatList').props
  renderer.act(() => {
    slice = renderer.create(
      createElement(
        Fragment,
        null,
        list.ListHeaderComponent,
        list.renderItem({ item: data[4], index: 4 }),
      ),
    )
  })
  type Node = { type: string; props: Record<string, unknown>; parent: Node }
  const controls = slice.root.findAll(
    (node: Node) => node.type === 'Pressable' && node.props.accessibilityRole === 'button',
  )
  assert.deepEqual(
    controls.map((node: Node) => node.props.accessibilityLabel),
    ['Select all', 'row-4'],
  )
  for (const [index, node] of controls.entries()) {
    const around: Node[] = []
    for (let at = node.parent; at; at = at.parent) if (at.type === 'View') around.push(at)
    for (const view of around) {
      assert.equal(view.props.accessible, undefined)
      assert.equal(view.props.importantForAccessibility, undefined)
    }
    // The cell still gives its place, and the row is not flattened away.
    const [cell, row] = around as [Node, Node]
    const place = cell.props.accessibilityCollectionItem as Record<string, unknown>
    assert.equal(place.rowIndex, index === 0 ? 0 : 5)
    assert.equal(place.heading, index === 0)
    assert.equal(row.props.collapsable, false)
    assert.equal((row.props.style as Record<string, unknown>).flexDirection, 'row')
  }
  renderer.act(() => {
    slice.unmount()
    root.unmount()
  })
})

test('before React Native 0.89 a cell is named with its header, and no shape is given', (t) => {
  // The prop crashes the app there (#512), and without it TalkBack says
  // neither the column nor the row.
  const platform = { OS: stub.Platform.OS, constants: stub.Platform.constants }
  t.after(() => {
    Object.assign(stub.Platform, platform)
  })
  stub.Platform.OS = 'android'
  stub.Platform.constants = { reactNativeVersion: { major: 0, minor: 88, patch: 0 } }
  let root: ReturnType<typeof renderer.create>
  let slice: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(
      createElement(WindowedTable, {
        data,
        columns,
        getRowKey,
        rowHeight: 32,
        maxHeight: 240,
        accessibilityLabel: 'Orders',
      }),
    )
  })
  const scroll = root.root.findByType('ScrollView').props
  assert.equal(scroll.accessibilityCollection, undefined)
  assert.equal(scroll.accessibilityLabel, undefined)
  const list = root.root.findByType('FlatList').props
  assert.equal(list.accessibilityLabel, 'Orders')
  renderer.act(() => {
    slice = renderer.create(list.renderItem({ item: data[0], index: 0 }))
  })
  assert.deepEqual(
    slice.root
      .findAll(
        (node: { type: string; props: Record<string, unknown> }) =>
          node.type === 'View' && node.props.accessible === true,
      )
      .map((cell: { props: Record<string, unknown> }) => cell.props.accessibilityLabel),
    ['ID, row-0', 'Value, Value 0'],
  )
  renderer.act(() => {
    slice.unmount()
    root.unmount()
  })
})
