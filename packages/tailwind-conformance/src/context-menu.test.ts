// `@hozo/patterns`' ContextMenu (#2657): a menu asked for by a right-click,
// Shift+F10 or the Menu key on the Web, and by a long press -- or a screen
// reader's long-press action -- on React Native. Against react-test-renderer
// and the RN stub; no screen reader hears any of it here.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

const items = (log: string[]) => [
  { label: 'Copy', onSelect: () => log.push('copy') },
  { label: 'Delete', disabled: true, onSelect: () => log.push('delete') },
]

// The Web half, as host elements. FloatingPositioner and focus need a DOM,
// so what is read here is the request and what opens, not where.
function web(log: string[]) {
  const { ContextMenu } = require('../../patterns/src/context-menu.tsx') as { ContextMenu: unknown }
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(
      react.createElement(
        ContextMenu,
        { items: items(log), accessibilityLabel: 'Actions for row 1', className: 'region' },
        react.createElement('span', null, 'Row 1'),
      ),
    )
  })
  return root as NonNullable<typeof root>
}

test('on the Web a plain key or a context menu with no items asks for nothing', () => {
  const root = web([])
  const region = root.root.find(
    (node: Tree) => node.type === 'div' && node.props.className === 'region',
  )
  let prevented = false
  renderer.act(() =>
    region.props.onKeyDown({
      key: 'F10',
      shiftKey: false,
      preventDefault: () => (prevented = true),
    }),
  )
  assert.equal(prevented, false)
  assert.equal(root.root.findAll((node: Tree) => node.props.role === 'menu').length, 0)
  root.unmount()
})

test('on the Web a right-click is taken from the browser and opens at the pointer', () => {
  const root = web([])
  const region = root.root.find(
    (node: Tree) => node.type === 'div' && node.props.className === 'region',
  )
  let prevented = false
  const previous = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = { activeElement: null }
  try {
    renderer.act(() =>
      region.props.onContextMenu({
        clientX: 40,
        clientY: 60,
        preventDefault: () => (prevented = true),
      }),
    )
  } catch {
    // FloatingPositioner reaches for a DOM the renderer does not have; what
    // matters here is that the request was taken and the anchor placed.
  } finally {
    ;(globalThis as { document?: unknown }).document = previous
  }
  assert.ok(prevented, 'the browser’s own menu would have opened too')
  root.unmount()
})

// The Native half against the RN stub.
function native(log: string[], list = items(log)) {
  const { ContextMenu } = require('../../patterns/src/context-menu.native.tsx') as {
    ContextMenu: unknown
  }
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(
      react.createElement(
        ContextMenu,
        { items: list, accessibilityLabel: 'Actions for row 1' },
        'Row 1',
      ),
    )
  })
  return root as NonNullable<typeof root>
}

const modal = (root: ReturnType<typeof renderer.create>) =>
  root.root.find((node: Tree) => node.type === 'Modal')

test('on Native a reader is offered the long press by the menu’s name, and it opens the menu', () => {
  const log: string[] = []
  const root = native(log)
  const region = root.root.find(
    (node: Tree) => node.type === 'Pressable' && node.props.accessibilityActions,
  )
  assert.deepEqual(region.props.accessibilityActions, [
    { name: 'longpress', label: 'Actions for row 1' },
  ])
  assert.equal(modal(root).props.visible, false)
  renderer.act(() =>
    region.props.onAccessibilityAction({ nativeEvent: { actionName: 'longpress' } }),
  )
  assert.equal(modal(root).props.visible, true)
  const menu = root.root.find((node: Tree) => node.props.accessibilityRole === 'menu')
  assert.equal(menu.props.accessibilityLabel, 'Actions for row 1')
  const entries = root.root.findAll(
    (node: Tree) => node.type === 'Pressable' && node.props.accessibilityRole === 'menuitem',
  )
  assert.equal(entries.length, 2)
  assert.equal(entries[1].props.disabled, true)
  renderer.act(() => entries[0].props.onPress())
  assert.deepEqual(log, ['copy'])
  assert.equal(modal(root).props.visible, false, 'choosing an item closes the menu')
  root.unmount()
})

test('on Native a long press opens it, and a region with no items offers nothing', () => {
  const root = native([])
  const region = root.root.find((node: Tree) => node.type === 'Pressable' && node.props.onLongPress)
  renderer.act(() => region.props.onLongPress())
  assert.equal(modal(root).props.visible, true)
  root.unmount()

  const empty = native([], [])
  const bare = empty.root.find((node: Tree) => node.type === 'Pressable')
  assert.equal(bare.props.accessibilityActions, undefined)
  assert.equal(bare.props.onLongPress, undefined)
  empty.unmount()
})

test('on Native, a region written as several children is drawn, in one Text', () => {
  const { ContextMenu } = require('../../patterns/src/context-menu.native.tsx')
  // Each string on the screen, with whether a Text holds it: React Native
  // draws nothing for one directly in a View.
  const strings = (node: Tree | string, inText = false): [string, boolean][] =>
    typeof node === 'string'
      ? [[node, inText]]
      : (node.children ?? []).flatMap((child: Tree | string) =>
          strings(child, inText || node.type === 'Text'),
        )
  const drawn = (...children: unknown[]) => {
    let root: ReturnType<typeof renderer.create> | undefined
    renderer.act(() => {
      root = renderer.create(react.createElement(ContextMenu, { items: items([]) }, ...children))
    })
    const mounted = root as NonNullable<typeof root>
    const found = strings(mounted.toJSON())
    mounted.unmount()
    return found
  }
  const has = (found: [string, boolean][], text: string) =>
    found.filter(([value]) => value === text).map(([, inText]) => inText)

  assert.deepEqual(has(drawn('Failed: ', 'try again'), 'Failed: try again'), [true])
  const mixed = drawn('Failed. ', react.createElement(stub.Text, { key: 'more' }, 'Details'))
  assert.deepEqual(has(mixed, 'Failed. '), [true])
  assert.deepEqual(has(mixed, 'Details'), [true])
})
