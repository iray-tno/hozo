// `@hozo/patterns`' Toast (#2657): the queue both platforms share, the Web
// viewport's live regions and landmark, and the Native viewport's
// announcements. Against react-test-renderer and the RN stub; no screen
// reader hears any of it here.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test, { mock } from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

// The engine subscribes to the screen reader once, when it is first
// imported; the stub keeps the listener so a test can turn the reader on.
const listeners = new Map<string, (value: unknown) => void>()
stub.AccessibilityInfo.isScreenReaderEnabled = async () => false
stub.AccessibilityInfo.addEventListener = (event: string, listener: (value: unknown) => void) => {
  listeners.set(event, listener)
  return { remove: () => {} }
}

type Handle = { show: (m: string, o?: object) => string; dismiss: (id: string) => void }
type State = {
  visible: { id: string; message: string }[]
  waiting: number
  pause: (r: string, p: boolean) => void
}

const queue = require('../../patterns/src/toast-queue.ts') as {
  HozoToastProvider: unknown
  useToast: () => Handle
  useToastState: () => State
}

function mountQueue(props: Record<string, unknown> = {}) {
  let handle: Handle | undefined
  let state: State | undefined
  function Probe() {
    handle = queue.useToast()
    state = queue.useToastState()
    return null
  }
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(
      react.createElement(queue.HozoToastProvider, props, react.createElement(Probe)),
    )
  })
  const act = (fn: () => void) => renderer.act(fn)
  return {
    act,
    get handle() {
      return handle as Handle
    },
    get state() {
      return state as State
    },
    unmount: () => act(() => root?.unmount()),
  }
}

test('a toast leaves by itself after its time, and one with an action stays twice as long', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const q = mountQueue({ duration: 1000 })
  q.act(() => {
    q.handle.show('Saved')
    q.handle.show('Deleted', { action: { label: 'Undo', onPress: () => {} } })
  })
  assert.deepEqual(
    q.state.visible.map((toast) => toast.message),
    ['Saved', 'Deleted'],
  )
  q.act(() => t.mock.timers.tick(1000))
  assert.deepEqual(
    q.state.visible.map((toast) => toast.message),
    ['Deleted'],
  )
  q.act(() => t.mock.timers.tick(1000))
  assert.deepEqual(q.state.visible, [])
  q.unmount()
})

test('a pause stops the clock, and a resumed toast has what it had left', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const q = mountQueue({ duration: 1000 })
  q.act(() => {
    q.handle.show('Saved')
  })
  q.act(() => t.mock.timers.tick(600))
  q.act(() => q.state.pause('hover', true))
  q.act(() => t.mock.timers.tick(5000))
  assert.equal(q.state.visible.length, 1, 'left while paused')
  // Two reasons: the clock waits for both to end.
  q.act(() => q.state.pause('focus', true))
  q.act(() => q.state.pause('hover', false))
  q.act(() => t.mock.timers.tick(5000))
  assert.equal(q.state.visible.length, 1, 'left while focus still paused it')
  q.act(() => q.state.pause('focus', false))
  q.act(() => t.mock.timers.tick(399))
  assert.equal(q.state.visible.length, 1, 'lost time it was not seen for')
  q.act(() => t.mock.timers.tick(1))
  assert.equal(q.state.visible.length, 0, 'got a fresh clock instead of what was left')
  q.unmount()
})

test('beyond max, toasts wait, and their time starts only when they show', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const q = mountQueue({ duration: 1000, max: 1 })
  q.act(() => {
    q.handle.show('One')
    q.handle.show('Two')
  })
  assert.deepEqual(
    q.state.visible.map((toast) => toast.message),
    ['One'],
  )
  assert.equal(q.state.waiting, 1)
  q.act(() => t.mock.timers.tick(1000))
  assert.deepEqual(
    q.state.visible.map((toast) => toast.message),
    ['Two'],
  )
  q.act(() => t.mock.timers.tick(999))
  assert.deepEqual(
    q.state.visible.map((toast) => toast.message),
    ['Two'],
    'spent time waiting',
  )
  q.unmount()
})

test('a toast given Infinity stays until dismissed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const q = mountQueue()
  let id = ''
  q.act(() => {
    id = q.handle.show('Offline', { duration: Number.POSITIVE_INFINITY })
  })
  q.act(() => t.mock.timers.tick(60_000))
  assert.equal(q.state.visible.length, 1)
  q.act(() => q.handle.dismiss(id))
  assert.equal(q.state.visible.length, 0)
  q.unmount()
})

test('useToast outside a provider says what is missing', () => {
  function Lonely() {
    queue.useToast()
    return null
  }
  const quiet = mock.method(console, 'error', () => {})
  try {
    assert.throws(
      () => renderer.act(() => renderer.create(react.createElement(Lonely))),
      /ToastProvider/,
    )
  } finally {
    quiet.mock.restore()
  }
})

// The Web half, rendered as host elements. Its DOM-only effects (F8, page
// visibility) are skipped where there is no document.
function web(show: (h: Handle) => void) {
  const { ToastViewport } = require('../../patterns/src/toast.tsx') as { ToastViewport: unknown }
  let handle: Handle | undefined
  function Probe() {
    handle = queue.useToast()
    return null
  }
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(
      react.createElement(
        queue.HozoToastProvider,
        null,
        react.createElement(Probe),
        react.createElement(ToastViewport, {
          toastClassName: 'toast',
          dangerToastClassName: 'danger',
        }),
      ),
    )
  })
  renderer.act(() => show(handle as Handle))
  return root as NonNullable<typeof root>
}

test('on the Web the message goes into a live region that was already there, and not into the toast', () => {
  const root = web((h) => {
    h.show('Saved')
  })
  const status = root.root.find((node: Tree) => node.props.role === 'status')
  assert.equal(status.findByType('span').props.children, 'Saved')
  const alert = root.root.find((node: Tree) => node.props.role === 'alert')
  assert.equal(alert.findAllByType('span').length, 0, 'a neutral toast was said assertively')
  const item = root.root.findByType('li')
  assert.equal(item.props.role, undefined, 'the toast itself is live, so it is heard twice')
  const section = root.root.findByType('section')
  assert.equal(section.props['aria-label'], 'Notifications')
  assert.equal(section.props.popover, 'manual', 'not lifted into the top layer')
  root.unmount()
})

test('two toasts shown in one tick are both said, each from its own region', () => {
  const root = web((h) => {
    h.show('Draft deleted')
    h.show('Could not reach the server', { tone: 'danger' })
  })
  const status = root.root.find((node: Tree) => node.props.role === 'status')
  assert.equal(status.findByType('span').props.children, 'Draft deleted')
  const alert = root.root.find((node: Tree) => node.props.role === 'alert')
  assert.equal(alert.findByType('span').props.children, 'Could not reach the server')
  root.unmount()

  const ios = native('ios', false, (h) => {
    h.show('Draft deleted')
    h.show('Could not reach the server', { tone: 'danger' })
  })
  assert.deepEqual(ios.announced, ['Draft deleted', 'Could not reach the server'])
  ios.root.unmount()
})

test('on the Web a danger toast is assertive and gets its class; its dismiss button is named for it', () => {
  const root = web((h) => {
    h.show('Payment failed', { tone: 'danger' })
  })
  const alert = root.root.find((node: Tree) => node.props.role === 'alert')
  assert.equal(alert.findByType('span').props.children, 'Payment failed')
  const item = root.root.findByType('li')
  assert.equal(item.props.className, 'toast danger')
  const dismiss = item.findAll((node: Tree) => node.type === 'button').at(-1)
  assert.equal(dismiss?.props['aria-label'], 'Dismiss: Payment failed')
  renderer.act(() => dismiss?.props.onClick())
  assert.equal(root.root.findAllByType('li').length, 0)
  root.unmount()
})

test('on the Web an action runs and dismisses its toast; Escape dismisses the focused one', () => {
  let undone = 0
  const root = web((h) => {
    h.show('Deleted', { action: { label: 'Undo', onPress: () => undone++ } })
    h.show('Saved')
  })
  const [first, second] = root.root.findAllByType('li')
  const undo = first.findAll((node: Tree) => node.type === 'button')[0]
  assert.equal(undo.props.children, 'Undo')
  renderer.act(() => undo.props.onClick())
  assert.equal(undone, 1)
  assert.equal(root.root.findAllByType('li').length, 1)
  renderer.act(() => second.props.onKeyDown({ key: 'Escape', stopPropagation: () => {} }))
  assert.equal(root.root.findAllByType('li').length, 0)
  root.unmount()
})

// The Native half against the RN stub.
function native(os: string, reader: boolean, show: (h: Handle) => void) {
  const announced: string[] = []
  const original = [stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS]
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => announced.push(text)
  stub.Platform.OS = os
  const { ToastViewport } = require('../../patterns/src/toast.native.tsx') as {
    ToastViewport: unknown
  }
  let handle: Handle | undefined
  let state: State | undefined
  function Probe() {
    handle = queue.useToast()
    state = queue.useToastState()
    return null
  }
  let root: ReturnType<typeof renderer.create> | undefined
  try {
    renderer.act(() => listeners.get('screenReaderChanged')?.(reader))
    renderer.act(() => {
      root = renderer.create(
        react.createElement(
          queue.HozoToastProvider,
          { duration: 1000 },
          react.createElement(Probe),
          react.createElement(ToastViewport),
        ),
      )
    })
    renderer.act(() => show(handle as Handle))
  } finally {
    ;[stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS] = original
  }
  return { root: root as NonNullable<typeof root>, announced, state: () => state as State }
}

test('on Native, iOS is told the message and Android gets a live region, assertive for danger', () => {
  const ios = native('ios', false, (h) => {
    h.show('Saved')
  })
  assert.deepEqual(ios.announced, ['Saved'])
  ios.root.unmount()

  const android = native('android', false, (h) => {
    h.show('Payment failed', { tone: 'danger' })
  })
  assert.deepEqual(android.announced, [], 'Android announces the region itself')
  const list = android.root.root.find(
    (node: Tree) => node.type === 'View' && node.props.accessibilityLiveRegion,
  )
  assert.equal(list.props.accessibilityLiveRegion, 'assertive')
  assert.equal(list.props.accessibilityLabel, 'Notifications')
  android.root.unmount()
})

test('on Native, with a screen reader on, a toast with an action waits to be dismissed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const withAction = native('ios', true, (h) => {
    h.show('Deleted', { action: { label: 'Undo', onPress: () => {} } })
  })
  renderer.act(() => t.mock.timers.tick(60_000))
  assert.equal(withAction.state().visible.length, 1, 'left before a reader could reach Undo')
  const buttons = withAction.root.root.findAll(
    (node: Tree) => node.type === 'Pressable' && node.props.accessibilityRole === 'button',
  )
  assert.deepEqual(
    buttons.map((node: Tree) => node.props.accessibilityLabel),
    [undefined, 'Dismiss: Deleted'],
  )
  withAction.root.unmount()

  const plain = native('ios', true, (h) => {
    h.show('Saved')
  })
  renderer.act(() => t.mock.timers.tick(1000))
  assert.equal(plain.state().visible.length, 0, 'a message with nothing to reach still leaves')
  plain.root.unmount()
})
