// React Native host contract and configurable Platform stub for Node
// verification of selective native controls (#2529 Track A-2).

import { createContext, createElement, type ReactNode } from 'react'

export type ColorValue = string
export type ColorSchemeName = 'light' | 'dark' | null | undefined
export type ViewStyle = Record<string, unknown>
export type TextStyle = Record<string, unknown>
export type StyleProp<T> = T | null | undefined | false | readonly StyleProp<T>[]
export type LayoutChangeEvent = {
  nativeEvent: { layout: { x: number; y: number; width: number; height: number } }
}

let currentOS: 'ios' | 'android' | 'web' = 'ios'

export function setTestPlatformOS(os: 'ios' | 'android' | 'web') {
  currentOS = os
}

export const Platform = {
  get OS() {
    return currentOS
  },
  select<T>(specifics: Partial<Record<'ios' | 'android' | 'web' | 'default', T>>): T | undefined {
    return specifics[currentOS] ?? specifics.default
  },
}

export const I18nManager = {
  isRTL: false,
  doLeftAndRightSwapInRTL: true,
}

export const StyleSheet = {
  create<T extends Record<string, unknown>>(styles: T): T {
    return styles
  },
  flatten(style: unknown): Record<string, unknown> {
    if (!style) return {}
    if (typeof style === 'function') {
      return StyleSheet.flatten(
        style({ pressed: false, hovered: false, focused: false, focusVisible: false }),
      )
    }
    if (Array.isArray(style)) {
      return Object.assign({}, ...style.map((entry) => StyleSheet.flatten(entry)))
    }
    return typeof style === 'object' ? (style as Record<string, unknown>) : {}
  },
}

export const ActionSheetIOS = {
  showActionSheetWithOptions(
    _options: { title?: string; options: string[]; cancelButtonIndex?: number },
    _callback: (buttonIndex: number) => void,
  ) {},
}

export const BackHandler = {
  addEventListener: () => ({ remove() {} }),
}

export const Keyboard = {
  metrics: () => undefined,
  addListener: () => ({ remove() {} }),
  dismiss() {},
}

export const Linking = {
  openURL: async () => {},
  getInitialURL: async () => null,
  addEventListener: () => ({ remove() {} }),
}

export const PanResponder = {
  create: (config: Record<string, unknown>) => ({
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

const WINDOW_METRICS = { width: 390, height: 844, scale: 3, fontScale: 1 }

export const Dimensions = {
  get: () => WINDOW_METRICS,
  addEventListener: () => ({ remove() {} }),
}

export function useWindowDimensions() {
  return WINDOW_METRICS
}

export const Appearance = {
  getColorScheme: (): ColorSchemeName => 'light',
  addChangeListener: () => ({ remove() {} }),
}

export function useColorScheme(): ColorSchemeName {
  return 'light'
}

export const AppState = {
  currentState: 'active',
  addEventListener: () => ({ remove() {} }),
}

export const AccessibilityInfo = {
  announceForAccessibility(_announcement: string) {},
  setAccessibilityFocus(_tag: number) {},
  sendAccessibilityEvent(_view: unknown, _eventType: string) {},
  isReduceMotionEnabled: async () => false,
  isInvertColorsEnabled: async () => false,
  addEventListener: () => ({ remove() {} }),
}

export function findNodeHandle(_view: unknown): number | null {
  return null
}

export const TurboModuleRegistry = {
  get: () => null,
  getEnforcing: () => null,
}

export const Easing = {
  linear: (v: number) => v,
  quad: (v: number) => v * v,
  ease: (v: number) => v,
  in: (fn: (v: number) => number) => fn,
  out: (fn: (v: number) => number) => fn,
  inOut: (fn: (v: number) => number) => fn,
  bezier: () => (v: number) => v,
}

class AnimatedValue {
  value: number
  constructor(value: number) {
    this.value = value
  }
  setValue(next: number) {
    this.value = next
  }
  addListener() {
    return '0'
  }
  removeListener() {}
  interpolate(config: unknown) {
    return { __animatedInterpolation: config }
  }
}

export const Animated = {
  View: (props: Record<string, unknown>) =>
    createElement('RNAnimatedView', props, props.children as ReactNode),
  Text: (props: Record<string, unknown>) =>
    createElement('RNAnimatedText', props, props.children as ReactNode),
  Value: AnimatedValue,
  ValueXY: class {
    x: AnimatedValue
    y: AnimatedValue
    constructor({ x, y }: { x: number; y: number }) {
      this.x = new AnimatedValue(x)
      this.y = new AnimatedValue(y)
    }
    setValue({ x, y }: { x: number; y: number }) {
      this.x.setValue(x)
      this.y.setValue(y)
    }
    stopAnimation() {}
    getTranslateTransform() {
      return [{ translateX: this.x }, { translateY: this.y }]
    }
  },
  createAnimatedComponent: <T>(c: T) => c,
  timing: () => ({
    start: (cb?: (res: { finished: boolean }) => void) => cb?.({ finished: true }),
    stop() {},
  }),
  loop: () => ({ start() {}, stop() {} }),
  sequence: () => ({ start() {}, stop() {} }),
  parallel: () => ({ start() {}, stop() {} }),
}

export const unstable_TextAncestorContext = createContext(false)

export function View(props: Record<string, unknown>) {
  return createElement('RNView', props, props.children as ReactNode)
}

export function Text(props: Record<string, unknown>) {
  return createElement('RNText', props, props.children as ReactNode)
}

export function Pressable(props: Record<string, unknown>) {
  const state = { pressed: false, hovered: false, focused: false }
  const style = typeof props.style === 'function' ? props.style(state) : props.style
  const children = typeof props.children === 'function' ? props.children(state) : props.children
  return createElement('RNPressable', { ...props, style }, children as ReactNode)
}

export function Modal(props: Record<string, unknown>) {
  if (props.visible === false) return null
  return createElement('RNModal', props, props.children as ReactNode)
}

export function ScrollView(props: Record<string, unknown>) {
  return createElement('RNScrollView', props, props.children as ReactNode)
}

export function FlatList(props: Record<string, unknown>) {
  return createElement('RNFlatList', props, props.children as ReactNode)
}

export function RefreshControl(props: Record<string, unknown>) {
  return createElement('RNRefreshControl', props)
}

export function TextInput(props: Record<string, unknown>) {
  return createElement('RNTextInput', props)
}

export function Image(props: Record<string, unknown>) {
  return createElement('RNImage', props)
}
