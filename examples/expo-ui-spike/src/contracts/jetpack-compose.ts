// Verbatim TypeScript component contracts extracted from `@expo/ui@58.2.0`
// (`build/jetpack-compose/{Host,Column,Row,FlowRow,Box,Text,Button,TextField,
// Image,Divider,Progress,Spacer,RNHostView,layout-types}.d.ts`) paired with a
// deterministic mock React host runtime for Node tests.

import { createElement, type ReactElement, type ReactNode, useRef } from 'react'
import type { ExpoModifier, ModifierConfig } from './jetpack-compose-modifiers.ts'
import type {
  ColorSchemeName,
  ColorValue,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from './react-native.ts'

export type PrimitiveBaseProps = {
  modifiers?: ExpoModifier[]
}

export type HorizontalArrangement =
  | 'start'
  | 'end'
  | 'center'
  | 'spaceBetween'
  | 'spaceAround'
  | 'spaceEvenly'
  | { spacedBy: number }

export type VerticalArrangement =
  | 'top'
  | 'bottom'
  | 'center'
  | 'spaceBetween'
  | 'spaceAround'
  | 'spaceEvenly'
  | { spacedBy: number }

export type HorizontalAlignment = 'start' | 'end' | 'center'
export type VerticalAlignment = 'top' | 'bottom' | 'center'
export type ContentAlignment =
  | 'topStart'
  | 'topCenter'
  | 'topEnd'
  | 'centerStart'
  | 'center'
  | 'centerEnd'
  | 'bottomStart'
  | 'bottomCenter'
  | 'bottomEnd'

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

export interface HostProps extends PrimitiveBaseProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  fitContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  useViewportSizeMeasurement?: boolean
  colorScheme?: ColorSchemeName
  seedColor?: ColorValue
  layoutDirection?: 'leftToRight' | 'rightToLeft'
  ignoreSafeAreaKeyboardInsets?: boolean
  children: ReactNode
  style?: StyleProp<ViewStyle>
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto'
}

export interface RNHostProps extends PrimitiveBaseProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  onLayout?: (event: LayoutChangeEvent) => void
  children: ReactElement
  modifiers?: ModifierConfig[]
}

export interface ColumnProps extends PrimitiveBaseProps {
  children?: ReactNode
  horizontalArrangement?: HorizontalArrangement
  verticalArrangement?: VerticalArrangement
  horizontalAlignment?: HorizontalAlignment
  verticalAlignment?: VerticalAlignment
}

export interface RowProps extends PrimitiveBaseProps {
  children?: ReactNode
  horizontalArrangement?: HorizontalArrangement
  verticalArrangement?: VerticalArrangement
  horizontalAlignment?: HorizontalAlignment
  verticalAlignment?: VerticalAlignment
}

export interface FlowRowProps extends PrimitiveBaseProps {
  children?: ReactNode
  horizontalArrangement?: HorizontalArrangement
  verticalArrangement?: VerticalArrangement
}

export interface BoxProps extends PrimitiveBaseProps {
  children?: ReactNode
  contentAlignment?: ContentAlignment
}

export type TextFontWeight =
  | 'normal'
  | 'bold'
  | '100'
  | '200'
  | '300'
  | '400'
  | '500'
  | '600'
  | '700'
  | '800'
  | '900'

export type TextFontStyle = 'normal' | 'italic'
export type TextAlign = 'left' | 'right' | 'center' | 'justify' | 'start' | 'end'
export type TextDecoration = 'none' | 'underline' | 'lineThrough'
export type TextOverflow = 'clip' | 'ellipsis' | 'visible'

export type TextStyle = {
  fontSize?: number
  fontWeight?: TextFontWeight
  fontStyle?: TextFontStyle
  fontFamily?: 'default' | 'sansSerif' | 'serif' | 'monospace' | 'cursive' | (string & {})
  textDecoration?: TextDecoration
  letterSpacing?: number
  background?: ColorValue
  textAlign?: TextAlign
  lineHeight?: number
}

export interface TextProps {
  children?: ReactNode
  color?: ColorValue
  overflow?: TextOverflow
  softWrap?: boolean
  maxLines?: number
  minLines?: number
  style?: TextStyle
  modifiers?: ModifierConfig[]
}

export type ButtonColors = {
  containerColor?: ColorValue
  contentColor?: ColorValue
  disabledContainerColor?: ColorValue
  disabledContentColor?: ColorValue
}

export type ButtonContentPadding = {
  start?: number
  top?: number
  end?: number
  bottom?: number
}

export interface ButtonProps {
  onClick?: () => void
  enabled?: boolean
  colors?: ButtonColors
  contentPadding?: ButtonContentPadding
  modifiers?: ModifierConfig[]
  children: ReactNode
}

export type TextFieldKeyboardType =
  | 'text'
  | 'number'
  | 'email'
  | 'phone'
  | 'decimal'
  | 'password'
  | 'ascii'
  | 'uri'
  | 'numberPassword'
  | 'passwordVisible'

export type TextFieldTextStyle = {
  textAlign?: 'left' | 'right' | 'center' | 'justify'
  color?: ColorValue
  fontSize?: number
  fontFamily?: string
  fontWeight?: TextFontWeight
  lineHeight?: number
  letterSpacing?: number
}

export interface BasicTextFieldProps {
  value?: ObservableState<string>
  autoFocus?: boolean
  enabled?: boolean
  readOnly?: boolean
  singleLine?: boolean
  maxLines?: number
  minLines?: number
  visualTransformation?: 'password' | 'none'
  maxLength?: number
  textStyle?: TextFieldTextStyle
  keyboardOptions?: { keyboardType?: TextFieldKeyboardType }
  onValueChange?: (value: string) => void
  onFocusChanged?: (focused: boolean) => void
  cursorColor?: ColorValue
  modifiers?: ModifierConfig[]
  children?: ReactNode
}

export type ImageContentScale =
  | 'fit'
  | 'crop'
  | 'fillBounds'
  | 'fillWidth'
  | 'fillHeight'
  | 'inside'
  | 'none'

export type ImageSource = number | { uri: string; width?: number; height?: number; scale?: number }

export interface ImageProps extends PrimitiveBaseProps {
  source: ImageSource
  contentScale?: ImageContentScale
  alignment?: ContentAlignment
  contentDescription?: string | null
  tint?: ColorValue
  alpha?: number
  onLoad?: () => void
  onError?: (error: string) => void
}

export interface DividerCommonConfig {
  thickness?: number
  color?: ColorValue
  modifiers?: ModifierConfig[]
}

export interface LinearProgressIndicatorProps {
  progress?: number | null
  color?: ColorValue
  trackColor?: ColorValue
  modifiers?: ModifierConfig[]
}

export interface SpacerProps {
  modifiers?: ExpoModifier[]
}

export function Host(props: HostProps) {
  return createElement('expo-compose-host', props, props.children)
}

export function RNHostView(props: RNHostProps) {
  return createElement('expo-compose-rn-host-view', props, props.children)
}

export function Column(props: ColumnProps) {
  return createElement('expo-compose-column', props, props.children)
}

export function Row(props: RowProps) {
  return createElement('expo-compose-row', props, props.children)
}

export function FlowRow(props: FlowRowProps) {
  return createElement('expo-compose-flow-row', props, props.children)
}

export function Box(props: BoxProps) {
  return createElement('expo-compose-box', props, props.children)
}

export function Text(props: TextProps) {
  return createElement('expo-compose-text', props, props.children)
}

export function Button(props: ButtonProps) {
  return createElement('expo-compose-button', props, props.children)
}

function BasicTextFieldImpl(props: BasicTextFieldProps) {
  return createElement('expo-compose-basic-text-field', props, props.children)
}

function BasicTextFieldPlaceholder(props: { children: ReactNode }) {
  return createElement('expo-compose-text-field-placeholder', props, props.children)
}

export const BasicTextField = Object.assign(BasicTextFieldImpl, {
  Placeholder: BasicTextFieldPlaceholder,
})

export function Image(props: ImageProps) {
  return createElement('expo-compose-image', props)
}

export function HorizontalDivider(props: DividerCommonConfig) {
  return createElement('expo-compose-horizontal-divider', props)
}

export function VerticalDivider(props: DividerCommonConfig) {
  return createElement('expo-compose-vertical-divider', props)
}

export function LinearProgressIndicator(props: LinearProgressIndicatorProps) {
  return createElement('expo-compose-linear-progress', props)
}

export function Spacer(props: SpacerProps) {
  return createElement('expo-compose-spacer', props)
}
