// `@hozo/patterns`' Alert on React Native (#983): a live region for Android,
// an announcement for iOS, and the text styles on the message's own Text.
// Against the RN stub; no screen reader hears any of it here.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

function alert(props: Record<string, unknown>, os: string) {
  const { Alert } = require('../../patterns/src/alert.native.tsx') as { Alert: unknown }
  const announced: string[] = []
  const original = [stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS]
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => announced.push(text)
  stub.Platform.OS = os
  let root: ReturnType<typeof renderer.create> | undefined
  try {
    renderer.act(() => {
      root = renderer.create(react.createElement(Alert, props))
    })
    renderer.act(() => {
      root?.update(react.createElement(Alert, { ...props, children: 'Saved again.' }))
    })
  } finally {
    ;[stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS] = original
  }
  const view = root?.root.find((node: Tree) => node.type === 'View')
  return { view, announced }
}

test('Android is given a live region and the role; iOS is told the message', () => {
  const android = alert({ live: 'assertive', children: 'Saved.' }, 'android')
  assert.equal(android.view.props.accessibilityLiveRegion, 'assertive')
  assert.equal(android.view.props.role, 'alert')
  assert.deepEqual(android.announced, [], 'Android announces the region itself')

  const ios = alert({ live: 'polite', children: 'Saved.' }, 'ios')
  assert.equal(ios.view.props.role, 'status')
  assert.deepEqual(ios.announced, ['Saved.', 'Saved again.'], 'when it appears and when it changes')
})

test('an alert that is not live says nothing on either platform', () => {
  for (const os of ['android', 'ios']) {
    const { view, announced } = alert({ children: 'Draft' }, os)
    assert.equal(view.props.accessibilityLiveRegion, undefined)
    assert.equal(view.props.role, undefined)
    assert.deepEqual(announced, [])
  }
})

test('the title is said before the message, and the buttons are outside the live region', () => {
  const pressed: string[] = []
  const props = {
    live: 'assertive',
    title: 'Payment failed',
    children: 'Declined.',
    action: { label: 'Try again', onPress: () => pressed.push('action') },
    onDismiss: () => pressed.push('dismiss'),
  }
  assert.deepEqual(alert(props, 'ios').announced, [
    'Payment failed. Declined.',
    'Payment failed. Saved again.',
  ])

  const { view, announced } = alert(props, 'android')
  assert.deepEqual(announced, [])
  assert.equal(view.props.accessibilityLiveRegion, undefined)
  const [region] = view.findAll(
    (node: Tree) => node.type === 'View' && node.props.accessibilityLiveRegion === 'assertive',
  )
  const buttons = (from: Tree) =>
    from.findAll(
      (node: Tree) => typeof node.type === 'string' && node.props.accessibilityRole === 'button',
    )
  assert.equal(region.props.role, 'alert')
  assert.equal(buttons(region).length, 0)
  const [action, dismiss] = buttons(view)
  assert.equal(dismiss.props.accessibilityLabel, 'Dismiss: Payment failed')
  renderer.act(() => action.props.onPress())
  renderer.act(() => dismiss.props.onPress())
  assert.deepEqual(pressed, ['action', 'dismiss'])
})

test('a message written as several children is drawn, and spoken, as one text', () => {
  const { Alert } = require('../../patterns/src/alert.native.tsx') as { Alert: unknown }
  const render = (...children: unknown[]) => {
    let root: ReturnType<typeof renderer.create> | undefined
    renderer.act(() => {
      root = renderer.create(react.createElement(Alert, { live: 'polite' }, ...children))
    })
    return root?.toJSON()
  }
  // React Native draws nothing for a string directly in a View.
  const bare = (node: Tree, inText = false): string[] =>
    typeof node === 'string'
      ? inText
        ? []
        : [node]
      : (node.children ?? []).flatMap((child: Tree) => bare(child, inText || node.type === 'Text'))

  const text = render('Not found.', ' Showing previous results.')
  assert.deepEqual(bare(text), [])
  assert.equal(text.children.length, 1)
  assert.deepEqual(text.children[0].children, ['Not found. Showing previous results.'])

  const mixed = render('Not found. ', react.createElement(stub.Text, { key: 'link' }, 'Retry'))
  assert.deepEqual(bare(mixed), [])
  assert.deepEqual(
    mixed.children.map((child: Tree) => child.children),
    [['Not found. '], ['Retry']],
  )

  // `alert` then updates to one string, so only the first announcement matters.
  const { announced } = alert({ live: 'polite', children: ['Not found.', ' Old rows.'] }, 'ios')
  assert.equal(announced[0], 'Not found. Old rows.')
})
