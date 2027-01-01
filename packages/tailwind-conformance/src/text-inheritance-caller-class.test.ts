// A caller's class on a component's outermost View, on React Native (#2569).
// On the Web it is a class on the element: its text properties reach every
// text inside, beat the component's own classes on that element (decision
// 009), and lose to anything nearer the text. Here the same scenes compile
// through the real Metro transform and render with the shipped runtime; only
// the project's class resolver is a stub, mapping a class list to its style.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { transformSync } from 'esbuild'
import { transformHozoSource } from '../../metro/src/transform.ts'
import { projectNativeText, type TextHostJson } from './text-inheritance-native-projection.ts'
import {
  flattenRuntimeStyle as flatten,
  loadTextInheritanceRuntime,
} from './text-inheritance-runtime-host.ts'

const require = createRequire(import.meta.url)
const React = require('react')
const renderer = require('react-test-renderer')
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const textRun = await import('@hozo/primitives/generated/text-run')

// What the generated resolver returns for the caller's classes below.
const RESOLVED: Record<string, object> = {
  'text-[20px] text-[#ff0000]': { fontSize: 20, color: '#ff0000' },
  'p-2 text-[20px] text-[#ff0000]': { padding: 8, fontSize: 20, color: '#ff0000' },
}

function render(component: string, use: string) {
  const runtime = loadTextInheritanceRuntime(React.createContext(14))
  const source = `import { cx, Text, View } from '@hozo/core'
${component}
export const Scene = () => ${use}
`
  const output = transformHozoSource(source, '/app/src/scene.tsx', '/app')!
  const js = transformSync(output, { loader: 'tsx', jsx: 'automatic', format: 'cjs' }).code
  const cjs = { exports: {} as Record<string, unknown> }
  new Function('require', 'module', 'exports', js)(
    (specifier: string) => {
      if (specifier === 'react' || specifier === 'react/jsx-runtime') return require(specifier)
      if (specifier === 'react-native') return runtime.native
      if (specifier === '@hozo/core/generated/inherited-leaves') return runtime
      if (specifier === '@hozo/core/generated/text-run') return textRun
      if (specifier === '@hozo/core/generated/environment') return { useHozoDark: () => false }
      if (specifier.endsWith('candidates.native.js'))
        return { hozoClasses: (classes: string) => RESOLVED[classes] }
      throw new Error(`Unexpected generated dependency ${specifier}\n${output}`)
    },
    cjs,
    cjs.exports,
  )
  let tree: ReturnType<typeof renderer.create>
  renderer.act(() => {
    tree = renderer.create(React.createElement(cjs.exports.Scene))
  })
  const json = tree!.toJSON() as TextHostJson
  const asNative = (node: TextHostJson): TextHostJson =>
    node === null || typeof node === 'string'
      ? node
      : Array.isArray(node)
        ? node.map(asNative)
        : {
            ...node,
            type: node.type === 'NativeText' ? 'Text' : node.type,
            children: node.children?.map(asNative) ?? null,
          }
  // Texts the compiler put in have no `testID` to be found by.
  const drawn: Record<string, unknown>[] = []
  const collect = (node: TextHostJson): void => {
    if (node === null || typeof node === 'string') return
    if (Array.isArray(node)) node.forEach(collect)
    else if (node.type === 'NativeText') drawn.push(flatten(node.props.style))
    else node.children?.forEach(collect)
  }
  collect(json)
  return { texts: projectNativeText(asNative(json), flatten), drawn, output }
}

const pick = (style: Record<string, unknown> | undefined) => ({
  fontSize: style?.fontSize,
  color: style?.color,
})

test("a caller's text classes beat the container's own, on a Text the build can see", () => {
  const { texts, output } = render(
    `const Card = ({ className }) => <View className={cx('text-[16px] text-[#333333]', className)}><Text testID="title">Title</Text></View>`,
    `<Card className="text-[20px] text-[#ff0000]" />`,
  )
  assert.deepEqual(pick(texts.title), { fontSize: 20, color: '#ff0000' }, output)
})

test('and lose to what the Text sets itself, or a container nearer it', () => {
  const { texts, output } = render(
    `const Card = ({ className }) => <View className={cx('p-4', className)}><Text testID="own" className="text-[12px]">a</Text><View className="text-[#0000ff]"><Text testID="nearer">b</Text></View></View>`,
    `<Card className="text-[20px] text-[#ff0000]" />`,
  )
  assert.deepEqual(pick(texts.own), { fontSize: 12, color: '#ff0000' }, output)
  assert.deepEqual(pick(texts.nearer), { fontSize: 20, color: '#0000ff' }, output)
})

test('only text fields reach the Text; the box keeps the rest', () => {
  const { texts, output } = render(
    `const Card = ({ className }) => <View className={cx('flex', className)}><Text testID="t">a</Text></View>`,
    `<Card className="p-2 text-[20px] text-[#ff0000]" />`,
  )
  assert.equal(texts.t.padding, undefined, output)
  assert.deepEqual(pick(texts.t), { fontSize: 20, color: '#ff0000' }, output)
})

test('children the build cannot see get them through the scope', () => {
  const { texts, output } = render(
    `const Card = ({ className, children }) => <View className={cx('text-[16px] text-[#333333]', className)}>{children}</View>`,
    `<Card className="text-[20px] text-[#ff0000]"><Text testID="child">x</Text></Card>`,
  )
  assert.deepEqual(pick(texts.child), { fontSize: 20, color: '#ff0000' }, output)
})

test("a caller's text classes beat the container's own on text that is not in a Text", () => {
  const container = (children: string) =>
    `const Card = ({ className, children }) => <View className={cx('text-[16px] text-[#333333]', className)}>${children}</View>`
  for (const children of ['Hi', '{children}', 'Hi {children}']) {
    const { drawn, output } = render(
      container(children),
      `<View><Card className="text-[20px] text-[#ff0000]">{'Ada'}</Card></View>`,
    )
    assert.deepEqual(
      drawn.map(pick),
      [{ fontSize: 20, color: '#ff0000' }],
      `${children}: ${output}`,
    )
  }
})
