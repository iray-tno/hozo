// `@hozo/patterns` on React Native: text a caller gives as a label, a trigger or
// a slide is in a `Text` however it is written. Against the RN stub, which
// says nothing about a string outside one, as a release build does not.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

type Node = Tree | string | null | readonly Node[]

function render(file: string, name: string, props: Record<string, unknown>): Node {
  const component = require(
    `../../${file.includes('/') ? file : `patterns/src/${file}`}.native.tsx`,
  )[name]
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(component, props))
  })
  const mounted = root as NonNullable<typeof root>
  // A Combobox draws its options once something is typed.
  for (const input of mounted.root.findAll((node: { type: unknown }) => node.type === 'TextInput'))
    renderer.act(() => input.props.onChangeText('a'))
  const tree = mounted.toJSON() as Node
  renderer.act(() => mounted.unmount())
  return tree
}

/** Each string, with whether a Text holds it: one that none holds is not drawn. */
const strings = (node: Node, inText = false): [string, boolean][] => {
  if (node === null) return []
  if (typeof node === 'string') return [[node, inText]]
  if (Array.isArray(node)) return node.flatMap((child) => strings(child, inText))
  const { type, children } = node as Tree
  return (children ?? []).flatMap((child: Tree | string) =>
    strings(child, inText || type === 'Text'),
  )
}

const option = (render: unknown) => [{ value: 'a', label: 'a', render }]
const slots: [slot: string, file: string, name: string, props: (text: unknown) => object][] = [
  ['RadioGroup label', 'radio', 'RadioGroup', (label) => ({ options: [{ value: 'a', label }] })],
  ['Menu trigger', 'menu', 'Menu', (trigger) => ({ trigger, items: [] })],
  ['Popover trigger', 'popover', 'Popover', (trigger) => ({ trigger })],
  ['Listbox option', 'listbox', 'Listbox', (text) => ({ options: option(text) })],
  ['Combobox option', 'combobox', 'Combobox', (text) => ({ options: option(text) })],
  [
    'Accordion header',
    'accordion',
    'Accordion',
    (header) => ({ items: [{ id: 'a', header, content: 'c' }] }),
  ],
  ['Carousel slide', 'carousel', 'Carousel', (children) => ({ children })],
  [
    'Carousel icon',
    'carousel',
    'Carousel',
    (previousIcon) => ({ previousIcon, children: ['a', 'b'] }),
  ],
  [
    'Pagination icon',
    'pagination',
    'Pagination',
    (previousIcon) => ({ previousIcon, pageCount: 3, defaultPage: 2 }),
  ],
  ['Chip label', 'chip', 'Chip', (children) => ({ children, defaultSelected: true })],
]

for (const [slot, file, name, props] of slots) {
  test(`${slot}: text is drawn however it is written`, () => {
    const drawn = (text: unknown) => {
      const all = strings(render(file, name, props(text) as Record<string, unknown>))
      assert.deepEqual(
        all.filter(([, inText]) => !inText),
        [],
      )
      return all.map(([string]) => string)
    }
    const h = react.createElement
    assert.ok(drawn('one string').includes('one string'))
    assert.ok(drawn(37).includes('37'))
    // One sentence, so one Text: two would be laid out as two boxes.
    assert.ok(drawn(h(react.Fragment, null, 'Tell ', 'Ada')).includes('Tell Ada'))
    const mixed = drawn(h(react.Fragment, null, 'See ', h(stub.Text, null, 'terms')))
    assert.ok(mixed.includes('See ') && mixed.includes('terms'))
  })
}

// These two draw each piece in a Text of its own, as they do several children.
const pieces: [slot: string, file: string, name: string, props: (text: unknown) => object][] = [
  ['Calendar day', 'form/src/calendar', 'Calendar', (day) => ({ renderDay: () => day })],
  ['FileDropzone children', 'form/src/file-dropzone', 'FileDropzone', (children) => ({ children })],
]
for (const [slot, file, name, props] of pieces) {
  test(`${slot}: text in a fragment is drawn`, () => {
    const text = react.createElement(react.Fragment, null, 'Day ', 37)
    const drawn = strings(render(file, name, props(text) as Record<string, unknown>))
    assert.ok(drawn.some(([string, inText]) => string === 'Day ' && inText))
    assert.ok(drawn.some(([string, inText]) => string === '37' && inText))
    assert.ok(drawn.every(([, inText]) => inText))
  })
}
