// An `Icon` of `@hozo/svg` has the colour of the text around it on React
// Native, where `currentColor` follows nothing.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadNativeModule, type Tree } from './native-render.ts'

const TAGS = ['Svg', 'Path', 'Circle', 'Ellipse', 'Line', 'Polygon', 'Polyline', 'Rect']
const stub = `data:text/javascript,${TAGS.map((tag) => `export const ${tag}='${tag}';`).join('')}`
const hook = registerHooks({
  resolve: (specifier, context, next) =>
    specifier === 'react-native-svg' ? { url: stub, shortCircuit: true } : next(specifier, context),
})
after(() => hook.deregister())

const { act, create } = (await import('react-test-renderer' as string)).default
const { createElement } = await import('react')
const { Icon } = await import(
  new URL('../../svg/dist/icon.native.js', import.meta.url).href as string
)
const icon = [
  ['path', { d: 'M0 0' }],
  ['circle', { r: 1, fill: 'currentColor' }],
]
const { InButton, InView } = loadNativeModule(`
import { Pressable, View } from '@hozo/core'
export const InButton = ({ disabled, children }) => (
  <Pressable disabled={disabled} className="text-red-500 disabled:text-gray-500">{children}</Pressable>
)
export const InView = ({ children }) => <View className="text-red-500">{children}</View>
`) as Record<string, never>

function paint(around: never | undefined, props: object, own: object = {}) {
  const drawn = createElement(Icon, { icon, ...own })
  let tree: { root: Tree } | undefined
  act(() => {
    tree = create(around ? createElement(around, props, drawn) : drawn)
  })
  const find = (type: string) =>
    (tree as { root: { findByType(type: string): Tree } }).root.findByType(type).props
  assert.equal(find('Svg').stroke, 'currentColor')
  return find('Svg').color
}

test('the colour is the one the text has', () => {
  assert.equal(paint(InButton, {}), '#fb2c36')
  assert.equal(paint(InButton, { disabled: true }), '#6a7282')
  assert.equal(paint(InView, {}), '#fb2c36')
})

test('its own wins, and with none around it is the default, black', () => {
  assert.equal(paint(InButton, {}, { color: 'blue' }), 'blue')
  assert.equal(paint(undefined, {}), undefined)
})

test("a Button's icon has the colour of its text and is hidden", () => {
  const ui = fileURLToPath(new URL('../../ui/src', import.meta.url))
  const source = readFileSync(`${ui}/button-icon.tsx`, 'utf8')
  const { ButtonIcon } = loadNativeModule(source, ui) as Record<string, never>
  let tree: { root: Tree } | undefined
  act(() => {
    const props = { icon: createElement(Icon, { icon }), size: 'md', at: 'start' }
    tree = create(createElement(InButton, null, createElement(ButtonIcon, props)))
  })
  const { root } = tree as unknown as { root: { findByType(type: string): Tree } }
  const svg = root.findByType('Svg')
  assert.deepEqual([svg.props.color, svg.props.width], ['#fb2c36', 18])
  assert.equal(root.findByType('View').props['aria-hidden'], true)
})
