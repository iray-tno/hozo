// `@hozo/patterns`' AlertDialog (#2929): one answer at a time. The Native half
// against react-test-renderer and the RN stub, and the Web half's markup. Focus
// and Escape are the browser's, and are asked of one in
// `examples/storybook-demo/scripts/alert-dialog.test.mjs`.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

const base = {
  open: true,
  title: 'Delete this project?',
  description: 'This cannot be undone.',
  confirmLabel: 'Delete',
}

function native(props: Record<string, unknown>) {
  const { AlertDialog } = require('../../patterns/src/alert-dialog.native.tsx')
  let root: ReturnType<typeof renderer.create> | undefined
  const element = (more: Record<string, unknown>) =>
    react.createElement(AlertDialog, { ...base, ...props, ...more })
  renderer.act(() => {
    root = renderer.create(element({}))
  })
  const mounted = root as NonNullable<typeof root>
  return {
    root: mounted.root,
    unmount: () => mounted.unmount(),
    set: (more: Record<string, unknown>) => renderer.act(() => mounted.update(element(more))),
    buttons: () =>
      mounted.root.findAll(
        (node: Tree) => node.type === 'Pressable' && node.props.accessibilityRole === 'button',
      ),
  }
}

test('on Native the question is read before the answers, the safe one first', () => {
  const dialog = native({})
  const said = dialog.root
    .findAll((node: Tree) => node.type === 'Text')
    .map((node: Tree) => node.props.children)
  assert.deepEqual(said, ['Delete this project?', 'This cannot be undone.', 'Cancel', 'Delete'])
  // A reader stops at the title when it opens, so the title says both.
  const title = dialog.root.find(
    (node: Tree) => node.type === 'Text' && node.props.accessibilityRole === 'header',
  )
  assert.equal(title.props.accessibilityHint, 'This cannot be undone.')
  dialog.unmount()
})

test('on Native, Back declines and a press on the scrim does nothing', () => {
  const log: string[] = []
  const dialog = native({ onCancel: () => log.push('cancel'), scrimClassName: 'bg-black' })
  const scrim = dialog.root.find(
    (node: Tree) => node.type === 'Pressable' && node.props.accessible === false,
  )
  assert.equal(scrim.props.onPress, undefined)
  renderer.act(() => dialog.root.find((node: Tree) => node.type === 'Modal').props.onRequestClose())
  assert.deepEqual(log, ['cancel'])
  dialog.unmount()
})

test('a confirmation being carried out is not answered again', async () => {
  const log: string[] = []
  let finish = () => {}
  const dialog = native({
    onConfirm: () => {
      log.push('confirm')
      return new Promise<void>((resolve) => {
        finish = resolve
      })
    },
    onCancel: () => log.push('cancel'),
  })
  const [, confirm] = dialog.buttons()
  // Twice from one render, which is what a double press is.
  renderer.act(() => {
    confirm.props.onPress()
    confirm.props.onPress()
  })
  renderer.act(() => dialog.root.find((node: Tree) => node.type === 'Modal').props.onRequestClose())
  assert.deepEqual(log, ['confirm'])
  assert.deepEqual(
    dialog.buttons().map((node: Tree) => node.props.accessibilityState),
    [
      { disabled: true, busy: false },
      { disabled: true, busy: true },
    ],
  )
  await renderer.act(async () => finish())
  assert.deepEqual(
    dialog.buttons().map((node: Tree) => node.props.disabled),
    [false, false],
  )
  dialog.unmount()
})

test('a rejection gives the buttons back and is not swallowed', async () => {
  const unhandled: unknown[] = []
  const listeners = process.listeners('unhandledRejection')
  process.removeAllListeners('unhandledRejection')
  process.on('unhandledRejection', (reason) => unhandled.push(reason))
  try {
    const dialog = native({ onConfirm: () => Promise.reject(new Error('offline')) })
    await renderer.act(async () => dialog.buttons()[1].props.onPress())
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(dialog.root.find((node: Tree) => node.type === 'Modal').props.visible, true)
    assert.equal(dialog.buttons()[1].props.disabled, false)
    assert.equal((unhandled[0] as Error).message, 'offline')
    dialog.unmount()
  } finally {
    process.removeAllListeners('unhandledRejection')
    for (const listener of listeners) process.on('unhandledRejection', listener)
  }
})

test('closed while it waits, it opens again as a new question', () => {
  const dialog = native({ onConfirm: () => new Promise(() => {}) })
  renderer.act(() => dialog.buttons()[1].props.onPress())
  dialog.set({ open: false })
  dialog.set({ open: true })
  assert.equal(dialog.buttons()[1].props.disabled, false)
  dialog.unmount()
})

test('while it is closing, a press answers nothing', () => {
  const log: string[] = []
  const dialog = native({
    onConfirm: () => {
      log.push('confirm')
    },
    onCancel: () => log.push('cancel'),
  })
  dialog.set({ open: false })
  // The stub's Modal still renders its children, as one fading out does.
  for (const button of dialog.buttons()) renderer.act(() => button.props.onPress())
  assert.deepEqual(log, [])
  dialog.unmount()
})

test('on the Web it is an alertdialog named and described by its own text', () => {
  const { AlertDialog } = require('../../patterns/src/alert-dialog.tsx')
  const { renderToStaticMarkup } = require('react-dom/server')
  const html: string = renderToStaticMarkup(react.createElement(AlertDialog, base))
  const id = (attribute: string) => html.match(new RegExp(`${attribute}="([^"]+)"`))?.[1]
  assert.match(html, /<dialog[^>]* role="alertdialog"/)
  assert.ok(html.includes(`id="${id('aria-labelledby')}">Delete this project?</h2>`), html)
  assert.ok(html.includes(`id="${id('aria-describedby')}">This cannot be undone.</p>`), html)

  const { Dialog } = require('../../patterns/src/dialog.tsx')
  assert.doesNotMatch(
    renderToStaticMarkup(react.createElement(Dialog, { open: true })),
    /role=|aria-describedby/,
  )
})

test('on Native, a message written as several children is drawn, in one Text', () => {
  const { AlertDialog } = require('../../patterns/src/alert-dialog.native.tsx')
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
      root = renderer.create(react.createElement(AlertDialog, base, ...children))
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
