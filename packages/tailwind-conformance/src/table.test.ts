// `Table` (#144): the table elements on the Web, and on React Native a table
// that sizes each column from every cell in it -- the browser's automatic
// layout -- and names each data cell with its column for a reader. The
// Native half drives `onLayout` by hand against the RN stub; the widths are
// the ones the test reports, not a device's.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { loadNativeModule, type Tree } from './native-render.ts'
import { renderWeb } from './render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')
const { compile } = require('@hozo/compiler') as {
  compile: (source: string, filename?: string) => { jsx: string; css: string }[]
}
const flat = (node: { props: Record<string, unknown> } | undefined) =>
  stub.StyleSheet.flatten([node?.props.style].flat(Infinity))

const source = (tableClass: string, extra = '') => `
  import { Table, TableCaption, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@hozo/core'
  export function C({ rows }) {
    return (
      <Table className="${tableClass}"${extra}>
        <TableCaption>Orders</TableCaption>
        <TableHeader>
          <TableRow><TableHead>Item</TableHead><TableHead>Price</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.name}>
              <TableHead scope="row">{row.name}</TableHead>
              <TableCell className="text-right font-bold">{row.price}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )
  }`

const ROWS = [
  { name: 'Tea', price: '$4' },
  { name: 'Shortbread', price: '$12' },
]

test('on the Web: the table elements, a column header scoped to its column', () => {
  const [out] = compile(source('w-full text-sm'), 'C.tsx')
  assert.ok(out, 'the Web compiler lowered nothing')
  const [{ html }] = renderWeb([{ name: 'C', jsx: out.jsx }], { rows: ROWS })
  assert.match(html, /^<table class="hozo-0"><caption>Orders<\/caption><thead><tr>/, html)
  assert.match(html, /<th scope="col">Item<\/th><th scope="col">Price<\/th>/, html)
  // A row header keeps the scope its author gave it.
  assert.match(html, /<th scope="row">Shortbread<\/th><td class="hozo-\d+">\$12<\/td>/, html)
})

function mount(tableClass: string, extra = '', rows = ROWS) {
  const { C } = loadNativeModule(source(tableClass, extra))
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(C, { rows }))
  })
  return { root, C }
}

const layout = (node: Tree, width: number) =>
  renderer.act(() =>
    (node.props.onLayout as (event: unknown) => void)({
      nativeEvent: { layout: { x: 0, y: 0, width, height: 20 } },
    }),
  )
const cells = (root: ReturnType<typeof renderer.create>) =>
  root.root.findAll(
    (node: Tree) => node.type === 'View' && node.props.accessibilityCollectionItem !== undefined,
  )
const table = (root: ReturnType<typeof renderer.create>) =>
  root.root.findAll((node: Tree) => node.type === 'View' && node.props.onLayout !== undefined)[0]

/** Reports natural widths: Item 30, Price 40, Tea 25, $4 15, Shortbread 80, $12 22. */
function measure(root: ReturnType<typeof renderer.create>, available: number) {
  layout(table(root), available)
  const natural = [30, 40, 25, 15, 80, 22]
  cells(root).forEach((cell: Tree, index: number) => {
    layout(cell, natural[index] as number)
  })
}

test('on Native: hidden until measured, then every column as wide as its widest cell', () => {
  const { root } = mount('text-sm')
  const tableView = () =>
    root.root.findAll((node: Tree) => node.type === 'View' && node.props.testID === undefined)[1]
  assert.equal(flat(tableView()).opacity, 0, 'the unmeasured frame is shown')
  measure(root, 1000)
  assert.equal(flat(tableView()).opacity, undefined)
  const widths = cells(root).map((cell: Tree) => flat(cell).width)
  // Column 0 is the widest of Item, Tea, Shortbread; column 1 of Price, $4, $12.
  assert.deepEqual(widths, [80, 40, 80, 40, 80, 40])
  renderer.act(() => root.unmount())
})

test('on Native: w-full shares the room left over, in proportion', () => {
  const { root } = mount('w-full')
  measure(root, 240)
  const [first, second] = cells(root).map((cell: Tree) => flat(cell).width)
  assert.equal(first + second, 240)
  assert.equal(first / second, 80 / 40)
  renderer.act(() => root.unmount())
})

test('on Native: too wide shrinks in proportion, unless the table scrolls', () => {
  const narrow = mount('')
  measure(narrow.root, 60)
  const [a, b] = cells(narrow.root).map((cell: Tree) => flat(cell).width)
  assert.equal(a + b, 60)
  renderer.act(() => narrow.root.unmount())

  const scrolling = mount('', ' scrollable')
  measure(scrolling.root, 60)
  const [c, d] = cells(scrolling.root).map((cell: Tree) => flat(cell).width)
  assert.deepEqual([c, d], [80, 40])
  assert.equal(scrolling.root.root.findAll((node: Tree) => node.type === 'ScrollView').length, 1)
  renderer.act(() => scrolling.root.unmount())
})

test('on Native: a data cell is named with its column, and every cell knows its place', () => {
  const { root } = mount('')
  measure(root, 1000)
  const all = cells(root)
  const price = all[5]
  assert.equal(price.props.accessibilityLabel, 'Price, $12')
  assert.deepEqual(price.props.accessibilityCollectionItem, {
    rowIndex: 2,
    rowSpan: 1,
    columnIndex: 1,
    columnSpan: 1,
    heading: false,
  })
  // A column header is read as itself and heads its column -- through its
  // collection item, not a heading role (#804).
  assert.equal(all[1].props.accessibilityRole, undefined)
  assert.equal(all[1].props.accessibilityLabel, undefined)
  assert.equal(all[1].props.accessibilityCollectionItem.heading, true)
  // A row header heads its row, so it is not a column heading.
  assert.equal(all[4].props.accessibilityCollectionItem.heading, false)
  // The cell's text styles reach its text.
  const [text] = price.findAll((node: Tree) => node.type === 'Text')
  assert.equal(flat(text).textAlign, 'right')
  assert.equal(flat(text).fontWeight, '700')
  renderer.act(() => root.unmount())
})

test('on Native: parts wrapped in components are still a table, and its text styles reach every cell', () => {
  // How `@hozo/ui` is written: a component around each part, with a look on
  // it. The compiler reads one file at a time, so it cannot see the cells
  // from the table, nor hand them the table's size and colour.
  const parts = loadNativeModule(`
    import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@hozo/core'
    export const Whole = ({ children }) => <Table className="text-sm text-red-500">{children}</Table>
    export const Top = ({ children }) => <TableHeader>{children}</TableHeader>
    export const Middle = ({ children }) => <TableBody>{children}</TableBody>
    export const Bottom = ({ children }) => <TableFooter className="font-semibold">{children}</TableFooter>
    export const Line = ({ children }) => <TableRow className="border-b">{children}</TableRow>
    export const Name = ({ children }) => <TableHead className="text-blue-500">{children}</TableHead>
    export const Value = ({ children }) => <TableCell className="p-2">{children}</TableCell>
    for (const [part, components] of [['section', [Top, Middle, Bottom]], ['row', [Line]], ['head', [Name]], ['cell', [Value]]])
      for (const component of components) component.hozoTablePart = part`)
  const e = react.createElement
  const line = (Part: unknown, words: unknown[], key?: string) =>
    e(parts.Line, { key }, ...words.map((word, index) => e(Part, { key: index }, word)))
  let root: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(
      e(
        parts.Whole,
        null,
        e(parts.Top, null, line(parts.Name, ['Item', 'Price'])),
        e(
          parts.Middle,
          null,
          line(parts.Value, ['Tea', '$4'], 'tea'),
          line(parts.Value, ['Shortbread', e(Rich, null)], 'shortbread'),
        ),
        e(parts.Bottom, null, line(parts.Value, ['Sum', '$16'])),
      ),
    )
  })
  const natural = [30, 40, 25, 15, 80, 22, 28, 24]
  layout(table(root), 1000)
  cells(root).forEach((cell: Tree, index: number) => {
    layout(cell, natural[index] as number)
  })
  const all = cells(root)
  assert.deepEqual(
    all.map(
      (cell: Tree) => (cell.props.accessibilityCollectionItem as { rowIndex: number }).rowIndex,
    ),
    [0, 0, 1, 1, 2, 2, 3, 3],
  )
  // The widest of each column, not whichever cell reported last.
  assert.deepEqual(
    all.map((cell: Tree) => flat(cell).width),
    [80, 40, 80, 40, 80, 40, 80, 40],
  )
  assert.equal(all[3].props.accessibilityLabel, 'Price, $4')

  const text = (index: number) => flat(all[index].findAll((node: Tree) => node.type === 'Text')[0])
  const red = text(2).color
  assert.equal(text(2).fontSize, 14)
  assert.ok(red, 'the table gives its cells a colour')
  assert.notEqual(text(0).color, red, "a header's own colour wins")
  assert.equal(text(0).fontSize, 14)
  assert.deepEqual([text(6).fontWeight, text(6).color], ['600', red])
  // A cell holding more than words hands them to the Text inside it.
  assert.deepEqual([text(5).fontSize, text(5).color], [14, red])
  // None of it is left on a View, which React Native would warn about.
  for (const view of root.root.findAll((node: Tree) => node.type === 'View'))
    assert.equal(flat(view).color ?? flat(view).fontSize ?? flat(view).fontWeight, undefined)
  renderer.act(() => root.unmount())
})

const { Rich } = loadNativeModule(`
  import { Text } from '@hozo/core'
  export const Rich = () => <Text>$12 each</Text>`)

test('on Native: a change to a cell measures again', () => {
  const { root, C } = mount('')
  measure(root, 1000)
  renderer.act(() =>
    root.update(react.createElement(C, { rows: [...ROWS, { name: 'Scone', price: '$3' }] })),
  )
  const hidden = root.root.findAll((node: Tree) => node.type === 'View' && flat(node).opacity === 0)
  assert.equal(hidden.length, 1, 'a new row was drawn before it was measured')
  assert.ok(cells(root).every((cell: Tree) => flat(cell).width === undefined))
  renderer.act(() => root.unmount())
})

test('on Native: the table and each row stay views of their own, measured or not', () => {
  // What this buys is Android's to show: Tab goes row by row, and a button
  // that changes the table keeps focus. Here, that no state drops it.
  const { root } = mount('')
  const kept = () =>
    root.root.findAll((node: Tree) => node.type === 'View' && node.props.collapsable === false)
      .length
  assert.equal(kept(), 1 + 1 + ROWS.length, 'while it measures')
  measure(root, 1000)
  assert.equal(kept(), 1 + 1 + ROWS.length)
  renderer.act(() => root.unmount())
})

test('on Native: a changed table is measured without waiting for a layout event', () => {
  // React Native does not repeat `onLayout` for a frame that did not change,
  // and the widest cell of a column never changes it: here "Shortbread" and
  // "Price". No event is fired below, as none would come for those two.
  const natural = [
    [30, 40],
    [25, 15],
    [80, 22],
  ]
  const nodes = {
    createNodeMock: ({ props }: { props: Record<string, unknown> }) => ({
      measure(done: (...box: number[]) => void) {
        const at = props.accessibilityCollectionItem as
          | { rowIndex: number; columnIndex: number }
          | undefined
        const width = at ? natural[at.rowIndex]?.[at.columnIndex] : 1000
        done(0, 0, width ?? 0, 20, 0, 0)
      },
    }),
  }
  const { C } = loadNativeModule(source(''))
  let root: ReturnType<typeof renderer.create>
  const render = (rows: { name: string; price: unknown }[]) =>
    renderer.act(() => {
      const element = react.createElement(C, { rows })
      if (root) root.update(element)
      else root = renderer.create(element, nodes)
    })
  const state = () => ({
    hidden: root.root.findAll((node: Tree) => node.type === 'View' && flat(node).opacity === 0)
      .length,
    widths: cells(root).map((cell: Tree) => flat(cell).width),
  })
  render(ROWS)
  assert.deepEqual(state(), { hidden: 0, widths: [80, 40, 80, 40, 80, 40] })

  natural[1] = [25, 60]
  render([{ name: 'Tea', price: '$4,000' }, ROWS[1] as (typeof ROWS)[number]])
  assert.deepEqual(state(), { hidden: 0, widths: [80, 60, 80, 60, 80, 60] })
  renderer.act(() => root.unmount())
})

test('on Native: a cell holding more than text is measured again when its key changes', () => {
  const semantics = require('@hozo/semantics') as Record<string, unknown>
  let width = 50
  const e = react.createElement
  const Price = ({ amount }: { amount: string }) => e(stub.Text, null, amount)
  const table = (amount: string) =>
    e(
      semantics.Table,
      null,
      e(semantics.TableRow, null, e(semantics.TableCell, { key: amount }, e(Price, { amount }))),
    )
  let root: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(table('$4'), {
      // The table's own box has room for either.
      createNodeMock: ({ props }: { props: Record<string, unknown> }) => ({
        measure: (done: (...box: number[]) => void) =>
          done(0, 0, props.accessibilityCollectionItem ? width : 1000, 20, 0, 0),
      }),
    })
  })
  assert.equal(flat(cells(root)[0]).width, 50)
  width = 90
  renderer.act(() => root.update(table('$4,000')))
  assert.equal(flat(cells(root)[0]).width, 90)
  renderer.act(() => root.unmount())
})

test('on Native: a control in a cell stays a control of its own', () => {
  // Merged into its cell, a button has no focus of its own: VoiceOver does
  // not look inside an accessible view.
  const press = () => {}
  const { C } = loadNativeModule(`
    import { Button, Link, Table, TableCell, TableHead, TableRow, Text } from '@hozo/core'
    export const C = ({ press }) => (
      <Table>
        <TableRow><TableHead>Act</TableHead><TableHead><Link href="/s" onPress={press}>State</Link></TableHead></TableRow>
        <TableRow><TableCell><Button onPress={press}>Edit</Button></TableCell><TableCell>See <Link href="/x" onPress={press}>more</Link></TableCell></TableRow>
        <TableRow><TableCell><Text>None</Text></TableCell><TableCell>Open</TableCell></TableRow>
      </Table>
    )`)
  let root: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(react.createElement(C, { press }))
  })
  const all = cells(root)
  const [, linked, button, mixed, , open] = all
  for (const cell of [linked, button, mixed]) {
    assert.equal(cell.props.accessible, undefined)
    assert.equal(cell.props.accessibilityLabel, undefined)
  }
  // The button is a box, so it is not drawn inside a line of text.
  const pressable = button.findAll((node: Tree) => node.props.onPress === press)[0]
  assert.ok(pressable, 'the button was not drawn')
  for (let at = pressable.parent; at && at !== button; at = at.parent)
    assert.notEqual(at.type, 'Text')
  // Words beside a link still need a Text around them.
  assert.ok(mixed.findAll((node: Tree) => node.type === 'Text').length > 0)
  // A linked header still names the cells under it.
  assert.equal(open.props.accessibilityLabel, 'State, Open')
  renderer.act(() => root.unmount())
})

test('on Native: a component can say its words, and is left alone when it has something to press', () => {
  // How `Markdown` draws a cell with bold text or a link in it.
  const semantics = require('@hozo/semantics') as Record<string, unknown>
  const e = react.createElement
  const Marked = ({ words }: { words: string; onLinkPress?: () => void }) =>
    e(stub.Text, null, words)
  Marked.hozoWords = ({ words }: { words: string }) => words
  const row = (part: unknown, ...contents: unknown[]) =>
    e(semantics.TableRow, null, ...contents.map((content) => e(part, null, content)))
  let root: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(
      e(
        semantics.Table,
        null,
        row(semantics.TableHead, e(Marked, { words: ' Price ', onLinkPress: () => {} })),
        row(semantics.TableCell, e(Marked, { words: '\u00a0$4\u00a0' })),
        row(semantics.TableCell, e(Marked, { words: 'Ask', onLinkPress: () => {} })),
      ),
    )
  })
  assert.deepEqual(
    cells(root).map(({ props }: Tree) => [props.accessible, props.accessibilityLabel]),
    [
      [undefined, undefined],
      [true, 'Price, $4'],
      [undefined, undefined],
    ],
  )
  renderer.act(() => root.unmount())
})

test('uncompiled, the public names are the same table', async () => {
  const semantics = (await import('@hozo/semantics')) as Record<string, unknown>
  const e = react.createElement
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(
      e(
        semantics.Table,
        null,
        e(
          semantics.TableHeader,
          null,
          e(semantics.TableRow, null, e(semantics.TableHead, null, 'Price')),
        ),
        e(
          semantics.TableBody,
          null,
          e(semantics.TableRow, null, e(semantics.TableCell, null, '$4')),
        ),
      ),
    )
  })
  const found = cells(root)
  assert.equal(found[1].props.accessibilityLabel, 'Price, $4')
  assert.equal(found[1].props.accessibilityCollectionItem.rowIndex, 1)
  renderer.act(() => root.unmount())
})

/** `body` with the native side reporting Android and React Native 0.`minor`. */
function onAndroid(minor: number, body: () => void) {
  const was = { OS: stub.Platform.OS, constants: stub.Platform.constants }
  stub.Platform.OS = 'android'
  stub.Platform.constants = { reactNativeVersion: { major: 0, minor, patch: 0 } }
  try {
    body()
  } finally {
    Object.assign(stub.Platform, was)
  }
}

test('on Android: a table inside a list that counts its items keeps its rows out of that count', () => {
  // TalkBack reads a cell's row against the nearest collection, which here is
  // the list: "Coffee, 1 of 60" for the first row of any table in any item.
  const { HozoFlatList } = require('@hozo/primitives/generated/flat-list')
  const { C } = loadNativeModule(source(''))
  const said = (minor: number, inside: unknown, list: Record<string, unknown> = {}) => {
    let props: Record<string, unknown>[] = []
    onAndroid(minor, () => {
      let root: ReturnType<typeof renderer.create>
      renderer.act(() => {
        // The stub's list is a host that renders no items, so what would be
        // in its header or a row is handed over as its children.
        root = renderer.create(react.createElement(HozoFlatList, { data: [1], ...list }, inside))
      })
      props = root.root
        .findAll((node: Tree) => node.type === 'View' && node.props.accessible === true)
        .map((node: Tree) => node.props)
      renderer.act(() => root.unmount())
    })
    return props
  }
  const table = react.createElement(C, { rows: ROWS })
  const cells = said(89, table)
  assert.equal(cells.length, 6)
  assert.ok(cells.every((cell) => cell.accessibilityCollectionItem === undefined))
  // With no collection item to say so, the role marks a column header, and
  // only that: a row header heads its row.
  assert.deepEqual(
    cells.map((cell) => cell.accessibilityRole),
    ['header', 'header', undefined, undefined, undefined, undefined],
  )

  // Where the list says no length there is nothing to misread a row against,
  // so a cell is as it is on its own: before 0.89, and with the caller's own
  // cell renderer.
  for (const cells of [said(88, table), said(89, table, { CellRendererComponent: () => null })]) {
    assert.ok(cells.every((cell) => cell.accessibilityCollectionItem !== undefined))
    assert.ok(cells.every((cell) => cell.accessibilityRole === undefined))
  }
})

test('on Android: a table that scrolls says its shape, and leaves naming the column to TalkBack', () => {
  const read = (minor: number, extra: string) => {
    let found:
      | { scroll?: Record<string, unknown>; names: unknown[]; cells: Record<string, unknown>[] }
      | undefined
    onAndroid(minor, () => {
      const { root } = mount('', ` accessibilityLabel="Orders"${extra}`)
      found = {
        scroll: root.root.findAll((node: Tree) => node.type === 'ScrollView')[0]?.props,
        names: root.root
          .findAll((node: Tree) => node.props?.accessibilityLabel === 'Orders')
          .filter((node: Tree) => typeof node.type === 'string')
          .map((node: Tree) => node.type),
        cells: cells(root).map((node: Tree) => node.props),
      }
      renderer.act(() => root.unmount())
    })
    assert.ok(found)
    return found
  }

  const scrolling = read(89, ' scrollable')
  assert.deepEqual(scrolling.scroll?.accessibilityCollection, {
    itemCount: 6,
    rowCount: 3,
    columnCount: 2,
    hierarchical: false,
  })
  // The scroll area is what TalkBack names, and it would say a second one.
  assert.deepEqual(scrolling.names, ['ScrollView'])
  // "Price" comes from the column header; naming the cell with it as well had
  // it read twice.
  assert.equal(scrolling.cells[5]?.accessibilityLabel, undefined)
  // `itemIndex` has to be on every cell: React Native's scroll view reads it
  // with a `getInt` that takes the app down where it is missing.
  assert.deepEqual(
    scrolling.cells.map(
      (cell) => (cell.accessibilityCollectionItem as { itemIndex?: number }).itemIndex,
    ),
    [0, 1, 2, 3, 4, 5],
  )

  // Before 0.89 the prop crashes the app, and a table that does not scroll has
  // nowhere to put it: both stay as they were.
  for (const other of [read(88, ' scrollable'), read(89, '')]) {
    assert.equal(other.scroll?.accessibilityCollection, undefined)
    assert.deepEqual(other.names, ['View'])
    assert.equal(other.cells[5]?.accessibilityLabel, 'Price, $12')
    assert.equal(
      (other.cells[5]?.accessibilityCollectionItem as { itemIndex?: number } | undefined)
        ?.itemIndex,
      undefined,
    )
  }
})

test('on Android: a scrolling table keeps its own rows inside a list, and a table inside it has none', () => {
  const { HozoFlatList } = require('@hozo/primitives/generated/flat-list')
  const semantics = require('@hozo/semantics') as Record<string, unknown>
  const e = react.createElement
  const tableOf = (content: unknown, props?: Record<string, unknown>) =>
    e(semantics.Table, props, e(semantics.TableRow, null, e(semantics.TableCell, null, content)))
  onAndroid(89, () => {
    let root: ReturnType<typeof renderer.create>
    renderer.act(() => {
      root = renderer.create(
        e(HozoFlatList, { data: [1] }, tableOf(tableOf('Inner'), { scrollable: true })),
      )
    })
    const found = cells(root)
    assert.equal(found.length, 1, 'only the scrolling table has positions')
    assert.equal(found[0].props.accessibilityCollectionItem.itemIndex, 0)
    renderer.act(() => root.unmount())
  })
})
