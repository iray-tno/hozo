// Stands in for `react-native` when the Native output is rendered.
//
// React Native ships Flow-typed JavaScript that Node cannot parse, so the
// real package is not importable here. See `./native-render.ts` for what
// that means for what these tests establish -- in short, the tree Hozo
// builds is checked, React Native's runtime is not.
//
// Most components are strings, which `react-test-renderer` reports as host
// elements: `<View style={...}>` comes back as
// `{ type: 'View', props: { style } }`, so an assertion can be about what
// Hozo put there rather than about what React Native did with it.

import { createContext, createElement, useSyncExternalStore } from 'react'

export const View = 'View'
export const Text = 'Text'
// What `HozoLink` reads to become text inside text (decision 016). `Text`
// above is a string and provides nothing, so a link renders as the
// Pressable these trees were written against; `link-inside-text.test.ts`
// is where the nested-Text path is measured.
export const unstable_TextAncestorContext = createContext(false)
// RN executes a render-function child before handing it to the host. A bare
// string drops that child instead, hiding the OTP input/cells (#908). Keep
// style callbacks intact so the existing shape checks still inspect what an
// owner hands RN (especially Animated's callback-vs-array contract); flatten
// below evaluates them at rest when a test asks for the resolved look.
export function Pressable({ children, ...props }) {
  return createElement(
    'Pressable',
    props,
    typeof children === 'function' ? children({ pressed: false }) : children,
  )
}

/** The state a Pressable is in before anyone touches it. */
const RESTING = { pressed: false, hovered: false, focused: false, focusVisible: false }
export const TextInput = 'TextInput'
export const Image = 'Image'
export const ScrollView = 'ScrollView'
export const FlatList = 'FlatList'
export const RefreshControl = 'RefreshControl'
export const Modal = 'Modal'

const keyboardListeners = new Set()
export const Keyboard = {
  dismiss() {},
  metrics: () => undefined,
  addListener(name, listener) {
    const entry = { name, listener }
    keyboardListeners.add(entry)
    return { remove: () => keyboardListeners.delete(entry) }
  },
  /** Not React Native's: what a test calls to raise and lower one. */
  emitForTest(name, endCoordinates) {
    for (const entry of keyboardListeners) {
      if (entry.name === name) entry.listener({ endCoordinates })
    }
  },
}

// A public form barrel imports the NativeSelect transport even when a probe
// only renders other controls. Do not pretend this harness can open an OS UI.
export const ActionSheetIOS = {
  showActionSheetWithOptions() {
    throw new Error('the Native host probe cannot present an iOS action sheet')
  },
}

// Read off `globalThis` by the packages that wanted it until now, where
// React Native has never put it. Now imported, so the stub has to carry
// it -- which is the point: a missing import fails loudly here, and a
// global lookup returned `undefined` in silence.
export const BackHandler = {
  addEventListener: () => ({ remove: () => {} }),
}

export const Linking = {
  openURL: async () => {},
  // Launched by no URL, and none arrives: the acceptance screen listens for
  // the census walk's (#789) and stays itself here.
  getInitialURL: async () => null,
  addEventListener: () => ({ remove: () => {} }),
}

// The gesture responder, which the acceptance screen uses and nothing here
// had ever rendered. `examples/native-demo/App.tsx` calls
// `PanResponder.create` at the top of its body, so without this the whole
// screen throws before drawing anything -- which is what it did, and is
// why the first attempt to profile it offline got a stack trace instead of
// a number.
//
// `panHandlers` is the whole contract from the caller's side: a bag of
// `onStartShouldSetResponder`-shaped props spread onto a view. The
// callbacks are kept rather than dropped so a test can invoke them, but
// nothing here synthesises a gesture; that needs a device.
export const PanResponder = {
  create: (config) => ({
    panHandlers: {
      onStartShouldSetResponder: config.onStartShouldSetPanResponder,
      onMoveShouldSetResponder: config.onMoveShouldSetPanResponder,
      onResponderGrant: config.onPanResponderGrant,
      onResponderMove: config.onPanResponderMove,
      onResponderRelease: config.onPanResponderRelease,
      onResponderTerminate: config.onPanResponderTerminate,
    },
  }),
}

export const StyleSheet = {
  // Identity, deliberately. The real `create` returns opaque registry
  // values; the point here is to read back the style Hozo wrote. Whether
  // React Native would accept it is the type check's question, asked
  // against its declarations rather than its runtime.
  create: (styles) => styles,
  flatten: (style) => flattenStyle(style),
}

/**
 * Recursive, as React Native's is: a pattern passes a class list's resolved
 * styles as an array inside its style array. A Pressable's style callback is
 * read at rest.
 */
function flattenStyle(style) {
  if (typeof style === 'function') return flattenStyle(style(RESTING))
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle))
  return style || {}
}

// Drivable, unlike the rest of this file.
//
// These two used to drop their listeners on the floor and hand back a
// `remove` that removed nothing, which is fine for asserting what a tree
// looks like once. It is not enough to ask the question the runtime's own
// design makes -- that a component using only `md:` does not re-render
// when the window moves inside a breakpoint -- because answering it needs
// the event to actually arrive. See `runtime-cost.ts`.
//
// The `__hozo` prefix says these are the harness's, not React Native's. A
// stub that grows methods the real module lacks is a stub that stops
// being a stand-in.
let window = { width: 390, height: 844, scale: 3, fontScale: 1 }
const dimensionListeners = new Set()
export const Dimensions = {
  get: () => window,
  addEventListener: (_event, listener) => {
    dimensionListeners.add(listener)
    return { remove: () => dimensionListeners.delete(listener) }
  },
  __hozoSetWindow: (next) => {
    window = { ...window, ...next }
    for (const listener of dimensionListeners) listener({ window, screen: window })
  },
}

// The hook React Native builds on the same store, so a component reading it
// re-renders when `__hozoSetWindow` moves the window, as it would on a device.
const subscribeWindow = (onChange) => Dimensions.addEventListener('change', onChange).remove
export function useWindowDimensions() {
  return useSyncExternalStore(subscribeWindow, () => window)
}

let colorScheme = 'light'
const appearanceListeners = new Set()
export const Appearance = {
  getColorScheme: () => colorScheme,
  addChangeListener: (listener) => {
    appearanceListeners.add(listener)
    return { remove: () => appearanceListeners.delete(listener) }
  },
  __hozoSetColorScheme: (next) => {
    colorScheme = next
    for (const listener of appearanceListeners) listener({ colorScheme })
  },
}

// React Native's hook over the same store, so `__hozoSetColorScheme`
// re-renders a component that reads it, as a device's setting change does.
const subscribeAppearance = (onChange) => Appearance.addChangeListener(onChange).remove
export function useColorScheme() {
  return useSyncExternalStore(subscribeAppearance, () => colorScheme)
}

// Everything off, which is what a device reports until a user turns one
// on. The queries resolve asynchronously on the real platform, so the
// runtime starts at `false` and corrects itself; these return the same
// first answer without the crossing.
export const AccessibilityInfo = {
  announceForAccessibility: () => {},
  isReduceMotionEnabled: async () => false,
  isInvertColorsEnabled: async () => false,
  addEventListener: () => ({ remove: () => {} }),
  /**
   * The tags focus was moved to, in order, so a test can read what a screen
   * reader would have been pointed at. The platform has no way to ask what
   * holds accessibility focus now, so recording the calls is the only way to
   * check a component that requests it.
   */
  __hozoFocused: [],
  __hozoResetFocus() {
    this.__hozoFocused.length = 0
  },
  setAccessibilityFocus(reactTag) {
    this.__hozoFocused.push(reactTag)
  },
  sendAccessibilityEvent(handle, eventType) {
    if (eventType === 'focus') this.__hozoFocused.push(handle)
  },
}

const windowFocusListeners = []

export const AppState = {
  currentState: 'active',
  addEventListener: (type, handler) => {
    if (type !== 'focus') return { remove: () => {} }
    windowFocusListeners.push(handler)
    return {
      remove: () => {
        const at = windowFocusListeners.indexOf(handler)
        if (at !== -1) windowFocusListeners.splice(at, 1)
      },
    }
  },
  __hozoWindowFocus() {
    for (const listener of [...windowFocusListeners]) listener()
  },
}

// A view's tag, which is the only thing `setAccessibilityFocus` accepts.
//
// On a device every view has one. Here the host components are strings and a
// ref is whatever `createNodeMock` returned, so each of those objects is given
// a stable number the first time it is asked about. Numbers pass through, as
// they do on the platform, and nothing is given 0: React Native never issues
// it, and a falsy tag reads as "no view" in any caller that checks.
const handles = new WeakMap()
let lastHandle = 0

export function findNodeHandle(node) {
  if (node === null || node === undefined) return null
  if (typeof node === 'number') return node
  if (!handles.has(node)) handles.set(node, ++lastHandle)
  return handles.get(node)
}

// `ios`, arbitrarily but not silently: the stub renders one tree and the
// two platforms differ, so a test that cares has to say which it means.
// `list.native.ts` reads this to decide whether to send Android its
// collection information.
export const Platform = {
  OS: 'ios',
  select: (spec) => spec.ios ?? spec.native ?? spec.default,
}

export const I18nManager = {
  isRTL: false,
  doLeftAndRightSwapInRTL: true,
}

export const Easing = {
  linear: (value) => value,
  quad: (value) => value * value,
  ease: (value) => value,
  in: (easing) => easing,
  out: (easing) => easing,
  inOut: (easing) => easing,
  // Identity rather than a real cubic bezier: nothing here samples an
  // easing curve, and a wrong curve would be a wrong answer where a
  // missing function is an honest one. It is here because the runtime
  // calls it, and a stub that omits a method the real module has reports
  // the absence as a crash somewhere unrelated.
  bezier: () => (value) => value,
}

// No native modules here, which is what an app binary without one looks
// like: `@hozo/native` resolves its mover to `undefined` and the caller
// keeps its default. The acceptance screen imports it through the census
// walk (#789).
export const TurboModuleRegistry = {
  get: () => null,
  getEnforcing: (name) => {
    throw new Error(`TurboModuleRegistry.getEnforcing('${name}'): not in this stub`)
  },
}

export const Animated = {
  // A host element like the rest of this file. Absent until something
  // rendered `HozoAnimated`, which nothing did.
  View: 'Animated.View',
  Text: 'Animated.Text',
  Value: class {
    constructor(value) {
      this.value = value
      this.listeners = new Map()
      this.nextListener = 0
    }
    setValue(value) {
      this.value = value
      for (const listener of this.listeners.values()) listener({ value })
    }
    addListener(listener) {
      const id = String(this.nextListener++)
      this.listeners.set(id, listener)
      return id
    }
    removeListener(id) {
      this.listeners.delete(id)
    }
    interpolate(config) {
      return { __animatedInterpolation: config }
    }
  },
  ValueXY: class {
    constructor({ x, y }) {
      this.x = new Animated.Value(x)
      this.y = new Animated.Value(y)
    }
    setValue({ x, y }) {
      this.x.setValue(x)
      this.y.setValue(y)
    }
    stopAnimation() {}
    getTranslateTransform() {
      return [{ translateX: this.x }, { translateY: this.y }]
    }
  },
  createAnimatedComponent: (component) => component,
  // Counted, because when an animation *restarts* is the question one
  // of these components actually answers. `HozoAnimated` restarts on a
  // style change, and it knows the style changed only from a dependency
  // that nothing inside the effect reads -- which is the shape a linter
  // calls unnecessary. Nothing could see the difference until this
  // recorded it.
  // `finish` ends one by hand, for a test that needs to see what happens
  // when it does -- `Presence` waits for exactly that.
  timing: (value, config) => {
    const entry = { value, config, finish: () => {} }
    Animated.__hozoTimings.push(entry)
    return {
      start: (callback) => {
        entry.finish = (finished = true) => callback?.({ finished })
      },
      stop: () => {},
    }
  },
  __hozoTimings: [],
  __hozoResetTimings: () => {
    Animated.__hozoTimings.length = 0
    Animated.__hozoLoops.length = 0
  },
  // The loop's config is recorded for the same reason: how many times a
  // keyframe animation repeats is the question `useHozoKeyframes` answers.
  loop: (animation, config) => {
    Animated.__hozoLoops.push(config)
    return animation
  },
  __hozoLoops: [],
  sequence: (animations) => ({
    start: (callback) => animations.at(-1)?.start(callback),
    stop: () => {},
  }),
  parallel: () => ({ start: () => {}, stop: () => {} }),
}
