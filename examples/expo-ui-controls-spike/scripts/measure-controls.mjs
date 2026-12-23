// Measures selective `@expo/ui@58.2.1` controls (#2529 Track A-2):
// - Host & RNHostView boundary counts on `BookingSettingsScreen`
// - Warm render + Redux state-update timing (Default RN vs iOS vs Android)
// - Exact per-control parity & fallback inventory

import { performance } from 'node:perf_hooks'
import { installNativeHooks } from './native-loader.mjs'

installNativeHooks()

const React = await import('react')
const { default: TestRenderer, act } = await import('react-test-renderer')
const { HozoNativeControlsProvider } = await import('@hozo/behaviors')
const { setTestPlatformOS } = await import('react-native')
const { createExpoUiControls } = await import('../src/expo-ui-controls.ts')
const { createBookingStore } = await import('../src/store.ts')
const { BookingSettingsScreen } = await import('../src/booking-settings-screen.tsx')

function flatten(node) {
  if (!node || typeof node === 'string') return []
  if (Array.isArray(node)) return node.flatMap(flatten)
  return [node, ...(node.children ?? []).flatMap(flatten)]
}

function measureArm(label, os, useProvider, iterations = 200) {
  setTestPlatformOS(os)
  const controls = useProvider ? createExpoUiControls() : null

  const makeEl = (store) =>
    controls
      ? React.createElement(
          HozoNativeControlsProvider,
          { controls },
          React.createElement(BookingSettingsScreen, { store }),
        )
      : React.createElement(BookingSettingsScreen, { store })

  // Inspect tree shape (sheet closed vs sheet open)
  const closedStore = createBookingStore({ detailsOpen: false })
  let closedRoot = null
  act(() => {
    closedRoot = TestRenderer.create(makeEl(closedStore))
  })
  const closedNodes = flatten(closedRoot.toJSON())

  const openStore = createBookingStore({ detailsOpen: true })
  let openRoot = null
  act(() => {
    openRoot = TestRenderer.create(makeEl(openStore))
  })
  const openNodes = flatten(openRoot.toJSON())

  // Warmup
  for (let i = 0; i < 20; i++) {
    const s = createBookingStore()
    act(() => {
      const r = TestRenderer.create(makeEl(s))
      s.dispatch({ type: 'setCabinBudget', budget: 500 + (i % 5) * 50 })
      r.unmount()
    })
  }

  const t0 = performance.now()
  for (let i = 0; i < iterations; i++) {
    const s = createBookingStore()
    act(() => {
      const r = TestRenderer.create(makeEl(s))
      s.dispatch({ type: 'setCabinBudget', budget: 500 + (i % 5) * 50 })
      s.dispatch({ type: 'setNotifications', enabled: i % 2 === 0 })
      r.unmount()
    })
  }
  const avgMs = (performance.now() - t0) / iterations

  const count = (nodes, pred) => nodes.filter(pred).length
  const hostPrefix = os === 'ios' ? 'expo-swift-host' : 'expo-compose-host'
  const rnHostPrefix = os === 'ios' ? 'expo-swift-rn-host-view' : 'expo-compose-rn-host-view'

  return {
    label,
    closedHosts: count(closedNodes, (n) => n.type === hostPrefix),
    openHosts: count(openNodes, (n) => n.type === hostPrefix),
    closedRnHosts: count(closedNodes, (n) => n.type === rnHostPrefix),
    openRnHosts: count(openNodes, (n) => n.type === rnHostPrefix),
    totalNodesClosed: closedNodes.length,
    totalNodesOpen: openNodes.length,
    avgMs,
  }
}

const arms = [
  measureArm('Default RN (no provider)', 'ios', false),
  measureArm('iOS @expo/ui/swift-ui (selective)', 'ios', true),
  measureArm('Android @expo/ui/jetpack-compose (selective)', 'android', true),
]

console.log(
  '=== Selective @expo/ui@58.2.1 Controls Benchmark (BookingSettingsScreen, 200 iters) ===',
)
for (const arm of arms) {
  console.log(
    `${arm.label}: hosts(closed=${arm.closedHosts}, open=${arm.openHosts}), rnHostViews(closed=${arm.closedRnHosts}, open=${arm.openRnHosts}), nodes(closed=${arm.totalNodesClosed}, open=${arm.totalNodesOpen}), mean=${arm.avgMs.toFixed(3)} ms`,
  )
}
