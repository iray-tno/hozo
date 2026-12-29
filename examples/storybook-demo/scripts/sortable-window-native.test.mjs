// Native windowed SortableList tests (#2727): runs the actual React Native
// module under react-test-renderer to verify bounded mounting on 1,000 rows,
// pinned active row during scrolled drags, and accessibilityActions scrolling
// + accessibility focus retention across 1,000 rows.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const require = createRequire(import.meta.url)
const React = require('react')
const { createElement, forwardRef, useState } = React
const { act, create } = require('react-test-renderer')
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const rootPath = fileURLToPath(new URL('../../../', import.meta.url))

async function loadNativeSortable() {
  const scrollCalls = []
  const announcements = []
  const focusCalls = []
  const frameQueue = []

  class FakeValue {
    constructor(value) {
      this._value = value
    }
    setValue(value) {
      this._value = value
    }
    stopAnimation() {}
  }
  class FakeValueXY {
    constructor(initial = { x: 0, y: 0 }) {
      this.x = new FakeValue(initial.x)
      this.y = new FakeValue(initial.y)
    }
    setValue(next) {
      this.x.setValue(next.x)
      this.y.setValue(next.y)
    }
    stopAnimation() {}
    getTranslateTransform() {
      return [{ translateX: this.x }, { translateY: this.y }]
    }
  }

  const makeHost = (name) =>
    forwardRef((props, ref) => {
      if (ref) {
        const instance = {
          tag: name,
          accessibilityLabel: props.accessibilityLabel,
          scrollTo: (opts) => scrollCalls.push(opts),
          getNativeScrollRef: () => ({
            measureInWindow: (cb) => cb(0, 0, 320, 200),
          }),
          measure: (cb) => cb(0, 0, 40, 40, 0, 0),
          measureInWindow: (cb) => cb(0, 0, 40, 40),
        }
        if (typeof ref === 'function') ref(instance)
        else ref.current = instance
      }
      return createElement(name, props, props.children)
    })

  const View = makeHost('View')
  const ScrollView = makeHost('ScrollView')
  const AnimatedView = makeHost('AnimatedView')
  const Text = makeHost('Text')

  const rnStub = {
    View,
    ScrollView,
    Text,
    Platform: { OS: 'android' },
    I18nManager: { isRTL: false },
    Appearance: {
      getColorScheme: () => 'light',
      addChangeListener: () => ({ remove() {} }),
    },
    Dimensions: {
      get: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
      addEventListener: () => ({ remove() {} }),
    },
    PixelRatio: { get: () => 2, getFontScale: () => 1 },
    StyleSheet: {
      flatten: (style) =>
        Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : (style ?? {}),
    },
    AccessibilityInfo: {
      announceForAccessibility: (text) => announcements.push(text),
      sendAccessibilityEvent: (target, event) => focusCalls.push({ target, event }),
      isReduceMotionEnabled: () => Promise.resolve(true),
      isInvertColorsEnabled: () => Promise.resolve(false),
      isReduceTransparencyEnabled: () => Promise.resolve(false),
      isBoldTextEnabled: () => Promise.resolve(false),
      isGrayscaleEnabled: () => Promise.resolve(false),
      isHighTextContrastEnabled: () => Promise.resolve(false),
      isScreenReaderEnabled: () => Promise.resolve(false),
      addEventListener: () => ({ remove() {} }),
    },
    Easing: { bezier: () => (t) => t },
    Animated: {
      View: AnimatedView,
      Value: FakeValue,
      ValueXY: FakeValueXY,
      timing: (val, config) => ({
        start: () => val.setValue(config.toValue),
      }),
    },
    PanResponder: {
      create: (config) => ({ panHandlers: { __panConfig: config } }),
    },
  }

  const bundle = await build({
    stdin: {
      resolveDir: path.join(rootPath, 'packages/patterns/src'),
      contents: `export * from './sortable-list.native.tsx'
        export { setFocusedArrowBinder } from '@hozo/behaviors/native'`,
    },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    conditions: ['react-native'],
    external: ['react', 'react/jsx-runtime', 'react-native'],
  })

  const prevRAF = globalThis.requestAnimationFrame
  const prevCAF = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = (cb) => {
    frameQueue.push(cb)
    return frameQueue.length
  }
  globalThis.cancelAnimationFrame = () => {}

  const mod = { exports: {} }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    (name) => (name === 'react-native' ? rnStub : require(name)),
    mod,
    mod.exports,
  )

  return {
    setFocusedArrowBinder: mod.exports.setFocusedArrowBinder,
    SortableList: mod.exports.SortableList,
    SortableHandle: mod.exports.SortableHandle,
    scrollCalls,
    announcements,
    focusCalls,
    flushFrames: () => {
      const batch = frameQueue.splice(0)
      for (const cb of batch) cb(performance.now())
    },
    restore: () => {
      globalThis.requestAnimationFrame = prevRAF
      globalThis.cancelAnimationFrame = prevCAF
    },
  }
}

for (const rowHeight of [40, undefined]) {
  test(`Native sortable restores input only for accepted keyboard moves (rowHeight=${rowHeight})`, async () => {
    const env = await loadNativeSortable()
    let renderer
    try {
      let dispatch
      let restored = 0
      let accept = true
      let order
      env.setFocusedArrowBinder((host, alt, action) => {
        if (alt && host.accessibilityLabel === 'R0') dispatch = action
      })
      function Harness() {
        const [items, setItems] = useState(() => Array.from({ length: 10 }, (_, i) => `R${i}`))
        order = items
        return createElement(env.SortableList, {
          items,
          rowHeight,
          keyExtractor: (item) => item,
          itemLabel: (item) => item,
          accessibilityLabel: 'Tasks',
          onReorder: ({ from, to }) => {
            if (!accept) return
            const next = items.slice()
            next.splice(to, 0, ...next.splice(from, 1))
            setItems(next)
          },
          renderItem: ({ item }) =>
            createElement(env.SortableHandle, { accessibilityLabel: item }, item),
        })
      }
      act(() => {
        renderer = create(createElement(Harness))
      })
      const move = (up) => act(() => dispatch(up, () => restored++))
      for (const index of [1, 2, 3, 4, 5, 6, 7, 6]) {
        const before = restored
        move(index < order.indexOf('R0'))
        assert.equal(order.indexOf('R0'), index)
        assert.equal(restored, before)
        env.flushFrames()
        assert.equal(restored, before + 1)
      }
      accept = false
      move(true)
      env.flushFrames()
      assert.equal(restored, 8)
      assert.equal(env.focusCalls.length, 0)
    } finally {
      act(() => renderer?.unmount())
      env.restore()
    }
  })
}

test('Native windowed SortableList bounds views, pins active drag row, and moves accessibility focus across 1000 rows', async () => {
  const env = await loadNativeSortable()
  try {
    const { SortableList, SortableHandle, scrollCalls, announcements, focusCalls, flushFrames } =
      env
    const COUNT = 1000
    const reorders = []
    let latestOrder = []

    function Harness({ rowHeight }) {
      const [items, setItems] = useState(() =>
        Array.from({ length: COUNT }, (_, index) => `R${index}`),
      )
      latestOrder = items
      return createElement(SortableList, {
        items,
        rowHeight,
        overscan: 5,
        keyExtractor: (item) => item,
        itemLabel: (item) => item,
        accessibilityLabel: 'Tasks',
        style: { height: 200 },
        onReorder: (detail) => {
          reorders.push(detail)
          setItems((current) => {
            const next = current.slice()
            const [moved] = next.splice(detail.from, 1)
            next.splice(detail.to, 0, moved)
            return next
          })
        },
        renderItem: ({ item }) => createElement(SortableHandle, { accessibilityLabel: item }, item),
      })
    }

    let renderer
    act(() => {
      renderer = create(createElement(Harness, { rowHeight: 40 }))
    })

    const scrollView = () => renderer.root.findByType('ScrollView')
    const handles = () =>
      renderer.root.findAll(
        (node) => node.type === 'View' && node.props.accessibilityRole === 'button',
      )

    // Measure 200px viewport -> 5 visible + 5 overscan = 10 mounted rows, total height 40000.
    act(() => {
      scrollView().props.onLayout({ nativeEvent: { layout: { height: 200 } } })
    })
    assert.equal(scrollView().props.contentContainerStyle.height, 40000)
    assert.equal(handles().length, 10)
    assert.equal(handles()[0].props.accessibilityLabel, 'R0')
    assert.equal(handles()[9].props.accessibilityLabel, 'R9')

    // Scroll to row 50 -> only [45..59] mount (15 rows), R0 unmounts cleanly.
    act(() => {
      scrollView().props.onScroll({ nativeEvent: { contentOffset: { y: 2000 } } })
    })
    assert.equal(handles().length, 15)
    assert.equal(handles()[0].props.accessibilityLabel, 'R45')
    assert.equal(handles()[14].props.accessibilityLabel, 'R59')

    // Scroll back to top, pick up R0 via PanResponder, scroll to y=1200 mid-drag: R0 stays pinned!
    act(() => {
      scrollView().props.onScroll({ nativeEvent: { contentOffset: { y: 0 } } })
    })
    const pan = handles()[0].props.__panConfig
    assert.ok(pan, 'handle exposes PanResponder handlers')
    act(() => {
      pan.onPanResponderGrant({}, { x0: 20, y0: 20, dx: 0, dy: 0 })
    })
    assert.equal(scrollView().props.scrollEnabled, false, 'ScrollView pauses user scroll mid-drag')

    act(() => {
      scrollView().props.onScroll({ nativeEvent: { contentOffset: { y: 1200 } } })
      pan.onPanResponderMove({}, { dx: 0, dy: 140 })
      flushFrames()
    })
    const midLabels = handles().map((node) => node.props.accessibilityLabel)
    assert.equal(midLabels[0], 'R0', 'active row stays pinned while scrolled to row 30')
    assert.equal(midLabels[1], 'R25')
    assert.equal(midLabels.length, 16)

    // Release -> R0 drops past row 33 (1200 + 140 = 1340, past centre 1340 of row 33? 33*40+20=1340, 1200+140=1340 -> index 33).
    act(() => {
      pan.onPanResponderRelease({}, { dx: 0, dy: 140 })
    })
    assert.equal(scrollView().props.scrollEnabled, true)
    assert.deepEqual(reorders.at(-1), { key: 'R0', from: 0, to: 33 })
    assert.equal(latestOrder.indexOf('R0'), 33)

    // Screen reader accessibilityAction: move R0 to bottom (index 999) from index 33.
    const movedHandle = handles().find((node) => node.props.accessibilityLabel === 'R0')
    assert.ok(movedHandle, 'R0 is mounted in the post-drop window')
    focusCalls.length = 0
    scrollCalls.length = 0
    announcements.length = 0

    act(() => {
      movedHandle.props.onAccessibilityAction({ nativeEvent: { actionName: 'moveToBottom' } })
    })
    flushFrames()

    assert.deepEqual(reorders.at(-1), { key: 'R0', from: 33, to: 999 })
    assert.equal(latestOrder[999], 'R0')
    assert.deepEqual(scrollCalls.at(-1), { y: 39800, animated: false })
    assert.ok(
      handles().some((node) => node.props.accessibilityLabel === 'R0'),
      'R0 is mounted in the bottom window after moveToBottom',
    )
    assert.equal(focusCalls.at(-1)?.target?.accessibilityLabel, 'R0')
    assert.equal(focusCalls.at(-1)?.event, 'focus')
    assert.ok(
      announcements.some((text) => text.includes('R0') && text.includes('1000 of 1000')),
      `expected move announcement, got ${JSON.stringify(announcements)}`,
    )

    act(() => {
      renderer.unmount()
    })
  } finally {
    env.restore()
  }
})
