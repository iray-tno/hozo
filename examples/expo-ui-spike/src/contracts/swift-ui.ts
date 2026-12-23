// Verbatim TypeScript component contracts extracted from `@expo/ui@58.2.0`
// (`build/swift-ui/{Host,VStack,HStack,ZStack,ScrollView,Text,Button,Link,TextField,
// SecureField,Image,Divider,ProgressView,Spacer,RNHostView,types}.d.ts`) paired with
// a deterministic mock React host runtime for Node tests.

import { createElement, type ReactElement, type ReactNode, useRef } from 'react'
import type { ColorValue, LayoutChangeEvent, StyleProp, ViewStyle } from './react-native.ts'
import type { ViewModifier } from './swift-ui-modifiers.ts'

export type Alignment =
  | 'center'
  | 'leading'
  | 'trailing'
  | 'top'
  | 'bottom'
  | 'topLeading'
  | 'topTrailing'
  | 'bottomLeading'
  | 'bottomTrailing'
  | 'centerFirstTextBaseline'
  | 'centerLastTextBaseline'
  | 'leadingFirstTextBaseline'
  | 'leadingLastTextBaseline'
  | 'trailingFirstTextBaseline'
  | 'trailingLastTextBaseline'

export interface CommonViewModifierProps {
  testID?: string
  modifiers?: ViewModifier[]
}

export interface ObservableState<T> {
  value: T
  get(): T
  set(value: T): void
}

export function useNativeState<T>(initialValue: T): ObservableState<T> {
  const box = useRef<ObservableState<T> | null>(null)
  if (!box.current) {
    let current = initialValue
    box.current = {
      get value() {
        return current
      },
      set value(next: T) {
        current = next
      },
      get() {
        return current
      },
      set(next: T) {
        current = next
      },
    }
  }
  return box.current
}

export interface HostProps extends CommonViewModifierProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  fitContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  alignment?: Alignment
  useViewportSizeMeasurement?: boolean
  colorScheme?: 'light' | 'dark'
  seedColor?: ColorValue
  layoutDirection?: 'leftToRight' | 'rightToLeft'
  ignoreSafeArea?: 'all' | 'container' | 'keyboard'
  children: ReactNode
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto'
}

export interface RNHostViewProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  onLayout?: (event: LayoutChangeEvent) => void
  children: ReactElement
}

export interface VStackProps extends CommonViewModifierProps {
  children?: ReactNode
  alignment?: 'leading' | 'center' | 'trailing'
  spacing?: number
}

export interface HStackProps extends CommonViewModifierProps {
  children?: ReactNode
  alignment?: 'top' | 'center' | 'bottom' | 'firstTextBaseline' | 'lastTextBaseline'
  spacing?: number
}

export interface ZStackProps extends CommonViewModifierProps {
  children?: ReactNode
  alignment?: Alignment
}

export interface ScrollViewProps extends CommonViewModifierProps {
  children?: ReactNode
  axes?: 'vertical' | 'horizontal' | 'both'
  showsIndicators?: boolean
}

export interface TextProps extends CommonViewModifierProps {
  children?: ReactNode
  markdownEnabled?: boolean
}

export type ButtonRole = 'default' | 'cancel' | 'destructive' | 'close'

export interface ButtonProps extends CommonViewModifierProps {
  onPress?: () => void
  systemImage?: string
  role?: ButtonRole
  label?: string
  children?: ReactElement | ReactElement[]
  target?: string
}

export interface LinkProps extends CommonViewModifierProps {
  label?: string
  destination: string
  children?: ReactElement | ReactElement[]
}

export interface TextFieldProps extends CommonViewModifierProps {
  text?: ObservableState<string>
  maxLength?: number
  autoFocus?: boolean
  placeholder?: string
  onTextChange?: (text: string) => void
  onFocusChange?: (focused: boolean) => void
  axis?: 'horizontal' | 'vertical'
  children?: ReactNode
}

export interface SecureFieldProps extends CommonViewModifierProps {
  text?: ObservableState<string>
  placeholder?: string
  onTextChange?: (text: string) => void
}

export interface ImageProps extends CommonViewModifierProps {
  systemName?: string
  assetName?: string
  uiImage?: string
  size?: number
  color?: ColorValue
  variableValue?: number
  onPress?: () => void
}

export interface DividerProps extends CommonViewModifierProps {}

export interface ProgressViewProps extends CommonViewModifierProps {
  value?: number | null
  children?: ReactNode
}

export interface SpacerProps extends CommonViewModifierProps {
  minLength?: number
}

export function Host(props: HostProps) {
  return createElement('expo-swift-host', props, props.children)
}

export function RNHostView(props: RNHostViewProps) {
  return createElement('expo-swift-rn-host-view', props, props.children)
}

export function VStack(props: VStackProps) {
  return createElement('expo-swift-vstack', props, props.children)
}

export function HStack(props: HStackProps) {
  return createElement('expo-swift-hstack', props, props.children)
}

export function ZStack(props: ZStackProps) {
  return createElement('expo-swift-zstack', props, props.children)
}

export function ScrollView(props: ScrollViewProps) {
  return createElement('expo-swift-scroll-view', props, props.children)
}

export function Text(props: TextProps) {
  return createElement('expo-swift-text', props, props.children)
}

export function Button(props: ButtonProps) {
  return createElement('expo-swift-button', props, props.children)
}

export function Link(props: LinkProps) {
  return createElement('expo-swift-link', props, props.children)
}

export function TextField(props: TextFieldProps) {
  return createElement('expo-swift-text-field', props, props.children)
}

export function SecureField(props: SecureFieldProps) {
  return createElement('expo-swift-secure-field', props)
}

export function Image(props: ImageProps) {
  return createElement('expo-swift-image', props)
}

export function Divider(props: DividerProps) {
  return createElement('expo-swift-divider', props)
}

export function ProgressView(props: ProgressViewProps) {
  return createElement('expo-swift-progress-view', props, props.children)
}

export function Spacer(props: SpacerProps) {
  return createElement('expo-swift-spacer', props)
}
