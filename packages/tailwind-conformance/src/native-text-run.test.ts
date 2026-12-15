import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { loadNativeModule, type Tree } from './native-render.ts'

// #2779. A string beside an expression, in something that is not a Text.
// Each string used to get a Text of its own and the expression none, so
// React Native dropped the number from `Pressed {count} times`.

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

const { Counter, Total, WithIcon, Stateful, Comment, Own } = loadNativeModule(`
  import { Button, Pressable, Text, View } from '@hozo/core'
  export function Counter({ count }) {
    return <Pressable className="text-white">Pressed {count} times</Pressable>
  }
  export function Total({ count }) {
    return <View className="font-bold">Total: {count}</View>
  }
  export function WithIcon({ icon, label }) {
    return <Pressable className="text-white">Save {icon} to {label}</Pressable>
  }
  export function Stateful({ count }) {
    return (
      <Pressable onPress={() => {}} className="text-white active:text-red-500">
        Pressed {count}
      </Pressable>
    )
  }
  export function Comment() {
    return <View>Only text{/* not an expression */}</View>
  }
  export function Labelled({ children }) {
    return <Button className="text-white font-semibold">{children}</Button>
  }
  export function Own({ count }) {
    return <Labelled>Saved {count} files</Labelled>
  }`)

function mount(component: unknown, props: object = {}) {
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(component, props))
  })
  return root!
}
const texts = (root: ReturnType<typeof renderer.create>): Tree[] =>
  root.root.findAll((node: Tree) => node.type === 'Text')
const read = (root: ReturnType<typeof renderer.create>) =>
  texts(root).map((text) => [text.props.children].flat(Infinity).join(''))
const style = (tree: Tree | undefined): Record<string, unknown> =>
  stub.StyleSheet.flatten([tree?.props.style].flat(Infinity))

test('a number between two strings is in the same Text, with its spaces', () => {
  const root = mount(Counter, { count: 0 })
  assert.deepEqual(read(root), ['Pressed 0 times'])
  assert.equal(style(texts(root)[0]).color, '#fff')
})

test('a View does the same', () => {
  const root = mount(Total, { count: 3 })
  assert.deepEqual(read(root), ['Total: 3'])
  assert.equal(style(texts(root)[0]).fontWeight, '700')
})

test('an element keeps its place and stays out of the Text', () => {
  const icon = react.createElement(stub.View, { testID: 'icon' })
  const root = mount(WithIcon, { icon, label: 'disk' })
  assert.deepEqual(read(root), ['Save ', ' to disk'])
  const pressable = root.toJSON() as { children: { type: string }[] }
  assert.deepEqual(
    pressable.children.map((child) => child.type),
    ['Text', 'View', 'Text'],
  )
})

test('an expression that renders nothing leaves one Text', () => {
  const root = mount(WithIcon, { icon: null, label: 'disk' })
  assert.deepEqual(read(root), ['Save  to disk'])
})

test('a state style still reaches the text', () => {
  const root = mount(Stateful, { count: 1 })
  assert.equal(style(texts(root)[0]).color, '#fff')
  renderer.act(() => root.root.findByType('Pressable').props.onPressIn({ nativeEvent: {} }))
  assert.equal(style(texts(root)[0]).color, '#fb2c36')
})

test('a comment beside a string needs no run', () => {
  assert.deepEqual(read(mount(Comment)), ['Only text'])
})

test('a label handed to a component is one Text too', () => {
  const root = mount(Own, { count: 2 })
  assert.deepEqual(read(root), ['Saved 2 files'])
  assert.equal(style(texts(root)[0]).fontWeight, '600')
})

test('an owner that styles its label at run time styles a run, under its own look', async () => {
  const { HozoPressable } = await import('@hozo/primitives/generated/pressable')
  const { HozoTextRun } = await import('@hozo/primitives/generated/text-run')
  const h = react.createElement
  const run = h(HozoTextRun, { text: h(stub.Text, { style: { fontWeight: '700' } }) }, 'Row ', 2)
  const root = mount(HozoPressable, {
    hozoTextStyle: () => ({ color: '#fff', fontWeight: '400' }),
    children: run,
  })
  assert.deepEqual(read(root), ['Row 2'])
  assert.deepEqual(style(texts(root)[0]), { color: '#fff', fontWeight: '700' })
})
