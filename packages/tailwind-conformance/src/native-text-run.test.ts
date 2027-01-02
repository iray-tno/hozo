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

// The same rule for an expression with no string beside it. Nothing is around
// it when it runs but a call, so whatever is not text comes through untouched.
const lone = loadNativeModule(`
  import { Button, ListItem, Pressable, ScrollView, View } from '@hozo/core'
  import { useMemo } from 'react'
  export const InButton = ({ label }) => <Button className="font-bold">{label}</Button>
  export const InPressable = ({ label }) => <Pressable>{label}</Pressable>
  export const InView = ({ label }) => <View className="font-bold">{label}</View>
  export const InListItem = ({ label }) => <ListItem>{label}</ListItem>
  export const InScrollView = ({ label }) => <ScrollView>{label}</ScrollView>
  export const InFragment = ({ label }) => <View><>{label}</></View>
  export const SpreadButton = ({ label }) => <Spread>{label}</Spread>
  const Spread = ({ className, ...rest }) => <Button {...rest} />
  export const SpreadView = ({ label }) => <SpreadBox>{label}</SpreadBox>
  const SpreadBox = ({ className, ...rest }) => <View {...rest} />
  export const SpreadsBefore = ({ label }) => <Two view={{ testID: 'v' }}>{label}</Two>
  export const SpreadsAfter = ({ label }) => <Two view={{ children: label }} />
  const Two = ({ className, view, ...rest }) => <View {...rest} {...view} />
  export const SpreadMember = ({ label }) => <Member view={{ children: label }} />
  const Member = (props) => <View {...props.view} />
  export const SpreadProp = ({ label }) => <Prop view={{ children: label }} />
  const Prop = ({ view }) => <View {...view} />
  export const SpreadCall = ({ label }) => <View {...made(label)} />
  const made = (children) => ({ children })
  export const SpreadCallFirst = ({ label }) => <Box testID="x">{label}</Box>
  const Box = ({ className, ...rest }) => <View {...made(null)} {...rest} />
  export const SpreadHook = ({ label }) => { const view = useView(label); return <View {...view} /> }
  const useView = (children) => useMemo(() => ({ children }), [children])
  export const SpreadCallDivided = ({ label }) => <View {...made(label)} className="divide-y" />
  export const SpreadCallBefore = ({ label }) => <View {...made(label)} className="before:content-['']" />
  export const InFunction = ({ label }) => <Pressable>{() => label}</Pressable>
  export const InFunctionStyled = ({ label }) => (
    <Pressable className="p-4 hover:bg-red-500">{({ pressed }) => (pressed ? 'Down' : label)}</Pressable>
  )
  export const InPassedFunction = ({ label }) => <Passed>{() => label}</Passed>
  const Passed = ({ children }) => <Pressable>{children}</Pressable>
  export const Divided = ({ children }) => <View className="divide-y">{children}</View>`)

for (const [name, component] of Object.entries(lone)) {
  if (name === 'Divided') continue
  test(`a lone expression is drawn when it is text: ${name}`, () => {
    assert.deepEqual(read(mount(component, { label: 'Ada' })), ['Ada'])
    assert.deepEqual(read(mount(component, { label: 0 })), ['0'])
    assert.deepEqual(read(mount(component, { label: ['Tell ', 'Ada'] })), ['Tell Ada'])
    for (const nothing of [null, undefined, false, '', ' ']) {
      assert.deepEqual(read(mount(component, { label: nothing })), [])
    }
  })
}

test('a lone expression has the text styles of its element', () => {
  for (const name of ['InButton', 'InView']) {
    assert.equal(style(texts(mount(lone[name], { label: 'Ada' }))[0]).fontWeight, '700')
  }
})

test('a pressable that styles its label styles text in any form', () => {
  const { Labelled } = loadNativeModule(`
    import { Pressable } from '@hozo/core'
    export const Labelled = ({ label }) => (
      <Pressable accessibilityRole="button" className="font-bold">{label}</Pressable>
    )`)
  const h = react.createElement
  for (const label of ['Ada', ['A', 'da'], h(react.Fragment, null, 'A', 'da')]) {
    const root = mount(Labelled, { label })
    assert.deepEqual(read(root), ['Ada'])
    assert.equal(style(texts(root)[0]).fontWeight, '700')
  }
})

test('what is not text comes back as it was given', async () => {
  const { hozoLooseText } = await import('@hozo/primitives/generated/text-run')
  const h = react.createElement
  const text = () => h(stub.Text)
  const icon = h(stub.View, { key: 'icon' })
  for (const given of [icon, [icon, null], h(react.Fragment, null, icon), null, true]) {
    assert.equal(hozoLooseText(given as never, text), given)
  }
  // Beside text, an element is still the same one, under its own key.
  const mixed = hozoLooseText(['Save ', icon, 'now'] as never, text) as unknown[]
  assert.equal(mixed.length, 3)
  assert.equal(mixed[1], icon)
})

test('of several spreads the last with children brings them, even to nothing', () => {
  const { Two } = loadNativeModule(`
    import { View } from '@hozo/core'
    export const Two = ({ first, last }) => <View {...first} {...last} />`)
  const drawn = (first: object, last?: object) => read(mount(Two, { first, last }))
  assert.deepEqual(drawn({ children: 'a' }, { children: 'b' }), ['b'])
  assert.deepEqual(drawn({ children: 'a' }, { testID: 'x' }), ['a'])
  assert.deepEqual(drawn({ children: 'a' }), ['a'])
  assert.deepEqual(drawn({ children: 'a' }, { children: undefined }), [])
})

test('a spread is evaluated once, and its props come back as they were without text', async () => {
  const module = loadNativeModule(`
    import { View } from '@hozo/core'
    export const calls = []
    const make = (props) => { calls.push(1); return props }
    export const Called = ({ given }) => <View {...make(given)} testID="v" className="divide-y" />`)
  const tree = mount(module.Called, { given: { children: 'a' } })
  assert.deepEqual(read(tree), ['a'])
  assert.equal((module as unknown as { calls: number[] }).calls.length, 1)

  const { hozoSpreadChildren } = await import('@hozo/primitives/generated/text-run')
  const props = { children: ['x'] }
  assert.equal(
    hozoSpreadChildren(props, (children) => children),
    props,
  )
  assert.equal(
    hozoSpreadChildren(undefined, (children) => children),
    undefined,
  )
})

test('an element keeps its state when text beside it comes and goes', () => {
  let mounts = 0
  const Counted = () => {
    react.useEffect(() => void mounts++, [])
    return null
  }
  const icon = react.createElement(Counted, { key: 'icon' })
  const root = mount(lone.InView, { label: [icon] })
  renderer.act(() => root.update(react.createElement(lone.InView, { label: ['Hi', icon] })))
  assert.deepEqual(read(root), ['Hi'])
  assert.equal(mounts, 1)
})

test('a parent that styles each child still sees each of them', () => {
  const box = (key: string) => react.createElement(stub.View, { key, testID: key })
  const tree = mount(lone.Divided, { children: [box('a'), box('b'), 'end'] }).toJSON() as {
    children: Tree[]
  }
  const borders = tree.children.map((child) => Object.keys(style(child)).length > 0)
  assert.deepEqual(borders, [true, true, false])
})
