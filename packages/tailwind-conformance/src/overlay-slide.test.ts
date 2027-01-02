/** How a Native BottomSheet and Drawer come in, and follow a finger. What it looks like is for a device. */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const native = require('react-native')
// biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
type Any = any

const { HozoBottomSheet, HozoDrawer } = require('../../patterns/src/index.native.ts')
const windowHeight = native.Dimensions.get('window').height

// A drag delivers its moves once per frame, and Node has none.
globalThis.requestAnimationFrame ??= ((callback: () => void) => setTimeout(callback, 0)) as Any
globalThis.cancelAnimationFrame ??= ((id: Any) => clearTimeout(id)) as Any

function open(component: Any, props: object = {}) {
  native.Animated.__hozoResetTimings()
  let tree: Any
  const element = (more: object = {}) =>
    react.createElement(component, { open: true, accessibilityLabel: 'Panel', ...props, ...more })
  renderer.act(() => {
    tree = renderer.create(element())
  })
  const hosts = () => tree.root.findAll((node: Any) => typeof node.type === 'string')
  const panel = () => hosts().find((node: Any) => node.props.accessibilityLabel === 'Panel')
  const moved = () =>
    Object.values(native.StyleSheet.flatten(panel().props.style).transform[0])[0] as Any
  return {
    modal: () => hosts().find((node: Any) => node.type === 'Modal'),
    panel,
    moved,
    hosts,
    timings: () => native.Animated.__hozoTimings as Any[],
    measure: (layout: object) =>
      renderer.act(() => panel().props.onLayout({ nativeEvent: { layout } })),
    drag: (host: Any, moves: [number, number][], away: 'dx' | 'dy') => {
      const state = (at: number, velocity: number) => ({
        x0: 0,
        y0: 0,
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
        [away]: at,
        [away === 'dx' ? 'vx' : 'vy']: velocity,
      })
      renderer.act(() => host.props.onResponderGrant({}, state(0, 0)))
      for (const [at, velocity] of moves)
        renderer.act(() => host.props.onResponderMove({}, state(at, velocity)))
      const [at, velocity] = moves.at(-1)!
      renderer.act(() => host.props.onResponderRelease({}, state(at, velocity)))
    },
    finish: () => renderer.act(() => native.Animated.__hozoTimings.at(-1).finish()),
    update: (more: object) => renderer.act(() => tree.update(element(more))),
    close: () => renderer.act(() => tree.unmount()),
  }
}

const dragged = (node: Any) => typeof node.props.onResponderMove === 'function'

test('a sheet slides inside a Modal that only fades, so its scrim does not come up with it', () => {
  const at = open(HozoBottomSheet)
  assert.equal(at.modal().props.animationType, 'fade')
  assert.equal(at.moved().value, windowHeight, 'off screen until its height is known')
  at.measure({ height: 300 })
  assert.equal(at.moved().value, 300)
  assert.equal(at.timings().at(-1).config.toValue, 0)
  at.close()
})

test('a Drawer does the same from its own side', () => {
  for (const [side, sign] of [
    ['left', -1],
    ['right', 1],
  ] as const) {
    const at = open(HozoDrawer, { side })
    assert.equal(at.modal().props.animationType, 'fade')
    at.measure({ width: 320 })
    assert.deepEqual(at.moved().__animatedInterpolation.outputRange, [0, sign])
    assert.equal(at.timings().at(-1).value.value, 320)
    assert.equal(at.timings().at(-1).config.toValue, 0)
    at.close()
  }
})

test('the handle’s drag is around its button, where React Native’s Pressable cannot replace it', () => {
  const at = open(HozoBottomSheet, { detents: [0.5, 1] })
  at.measure({ height: 300 })
  const [grip] = at.hosts().filter(dragged)
  assert.equal(grip.type, 'View')
  const button = grip.findAll((node: Any) => node.type === 'Pressable')[0]
  assert.equal(button.props.accessibilityRole, 'button')
  assert.ok(!dragged(button))
  at.close()
})

test('a dragged sheet is where the finger is, and then slides to its nearest stop', () => {
  const at = open(HozoBottomSheet, { detents: [0.5, 1] })
  at.measure({ height: 300 })
  const [grip] = at.hosts().filter(dragged)
  const before = at.timings().length
  at.drag(grip, [[120, 0]], 'dy')
  const last = at.timings().at(-1)
  assert.ok(at.timings().length > before)
  assert.equal(last.config.toValue, 150, 'half of it')
  at.close()
})

test('a sheet dragged away goes back when its owner keeps it open', () => {
  let closes = 0
  const at = open(HozoBottomSheet, { onClose: () => closes++ })
  at.measure({ height: 300 })
  const [grip] = at.hosts().filter(dragged)
  at.drag(grip, [[280, 0]], 'dy')
  assert.equal(closes, 1)
  assert.equal(at.timings().at(-1).config.toValue, 0)
  at.close()
})

test('a closed panel leaves the way it came, and its Modal stays until it is out', () => {
  for (const [component, layout, out] of [
    [HozoBottomSheet, { height: 300 }, 300],
    [HozoDrawer, { width: 320 }, 320],
  ] as const) {
    const at = open(component)
    at.measure(layout)
    at.update({ open: false })
    assert.equal(at.timings().at(-1).config.toValue, out)
    assert.equal(at.modal().props.visible, true)
    assert.equal(at.modal().props.animationType, 'none')
    at.finish()
    assert.notEqual(at.modal()?.props.visible, true)
    at.close()
  }
})

test('each opening starts off screen again', () => {
  const at = open(HozoBottomSheet)
  at.measure({ height: 300 })
  const first = at.moved()
  at.update({ open: false })
  at.finish()
  at.update({ open: true })
  assert.notEqual(at.moved(), first)
  assert.equal(at.moved().value, 300)
  at.close()
})

test('opened again on its way out, it turns back from where it is', () => {
  const at = open(HozoBottomSheet)
  at.measure({ height: 300 })
  const first = at.moved()
  at.update({ open: false })
  renderer.act(() => first.setValue(120))
  at.update({ open: true })
  assert.equal(at.moved(), first)
  assert.equal(at.moved().value, 120)
  assert.equal(at.timings().at(-1).config.toValue, 0)
  at.close()
})
