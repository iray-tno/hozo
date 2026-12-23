/**
 * Table (#2657): a look on each part of a semantic table. What is checked is
 * that the table is still a table -- caption, scoped header cells, rows --
 * and that each part gets its own list, with `align` choosing the edge.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from './index.ts'

const order = () =>
  renderToStaticMarkup(
    h(
      Table,
      { className: 'max-w-md' },
      h(TableCaption, null, 'Your order'),
      h(
        TableHeader,
        null,
        h(TableRow, null, h(TableHead, null, 'Item'), h(TableHead, { align: 'end' }, 'Price')),
      ),
      h(
        TableBody,
        null,
        h(TableRow, null, h(TableCell, null, 'Tea'), h(TableCell, { align: 'end' }, '$4.00')),
      ),
      h(
        TableFooter,
        null,
        h(TableRow, null, h(TableCell, null, 'Total'), h(TableCell, { align: 'end' }, '$4.00')),
      ),
    ),
  )

const classOf = (tag = '') => (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/)
const tags = (html: string, name: string) =>
  Array.from(html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g')), ([tag]) => tag)

test('a Table is still a table: caption, header cells, rows, sections', () => {
  const html = order()
  assert.match(html, /^<table /)
  assert.match(html, /<caption[^>]*>Your order<\/caption>/)
  assert.equal(tags(html, 'th').length, 2)
  assert.match(html, /<thead[^>]*>.*<\/thead><tbody[^>]*>.*<\/tbody><tfoot[^>]*>.*<\/tfoot>/)
})

test("each part gets its own look, and the caller's class comes last", () => {
  const html = order()
  const table = classOf(tags(html, 'table')[0])
  assert.ok(table.includes('w-full'), table.join(' '))
  assert.equal(table.at(-1), 'max-w-md')
  for (const row of tags(html, 'tr')) assert.ok(classOf(row).includes('border-b'), row)
  assert.ok(classOf(tags(html, 'thead')[0]).includes('bg-hozo-surface-sunken'))
})

test('each part says which it is, so the React Native table can count its rows and columns', () => {
  const part = (component: unknown) => (component as { hozoTablePart?: string }).hozoTablePart
  assert.deepEqual([TableHeader, TableBody, TableFooter].map(part), [
    'section',
    'section',
    'section',
  ])
  assert.deepEqual([TableRow, TableHead, TableCell].map(part), ['row', 'head', 'cell'])
})

test('align="center" centres a header and its cells', () => {
  for (const Part of [TableHead, TableCell]) {
    const html = renderToStaticMarkup(h(Part, { align: 'center' }, 'Seats'))
    assert.match(html, /\btext-center\b/)
    assert.doesNotMatch(html, /\btext-(start|end)\b/)
  }
})

test('align="end" puts a header and its cells at the end of the line, and start is the default', () => {
  const html = order()
  const [item, price] = tags(html, 'th')
  assert.ok(classOf(item).includes('text-start'))
  assert.ok(classOf(price).includes('text-end'))
  const cells = tags(html, 'td')
  assert.ok(classOf(cells[0]).includes('text-start'))
  assert.ok(classOf(cells[1]).includes('text-end'))
})
