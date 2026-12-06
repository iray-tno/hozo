// Contract types extracted from `margelo/nitro-ui@0.4.0`
// (`packages/nitro-ui-renderer/src/types/LayoutStyleProps.ts`, `StylePropSetters.ts`,
// `ViewPropSetters.ts`, `ColorValue.ts`, and `components/{View,Text,TextInput,Image,ScrollView}`),
// paired with a deterministic mock React host runtime so compiled NitroUI TSX can be both
// type-checked by `tsc` and mounted in Node tests without pulling alpha/nightly native deps.

import { createElement, type ReactNode } from 'react'

export type ColorValue = number | string

export type LayoutLength = number | `${number}%`
export type MarginLength = LayoutLength | 'auto'

export type Position = 'static' | 'relative' | 'absolute'
export type FlexDirection = 'row' | 'column' | 'row-reverse' | 'column-reverse'
export type FlexWrap = 'nowrap' | 'wrap' | 'wrap-reverse'
export type JustifyContent =
  | 'flex-start'
  | 'flex-end'
  | 'center'
  | 'space-between'
  | 'space-around'
  | 'space-evenly'
export type AlignItems = 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline'
export type AlignSelf = 'auto' | AlignItems
export type Overflow = 'visible' | 'hidden' | 'scroll'

/** Exact 43-property `LayoutStyleProps` surface from `nitro-ui-renderer@0.4.0`. */
export interface LayoutStyleProps {
  position?: Position
  top?: LayoutLength
  right?: LayoutLength
  bottom?: LayoutLength
  left?: LayoutLength

  flex?: number
  flexDirection?: FlexDirection
  flexWrap?: FlexWrap
  gap?: LayoutLength
  rowGap?: LayoutLength
  columnGap?: LayoutLength
  flexShrink?: number
  flexGrow?: number

  justifyContent?: JustifyContent
  alignItems?: AlignItems
  alignSelf?: AlignSelf

  width?: LayoutLength
  height?: LayoutLength
  minWidth?: LayoutLength
  maxWidth?: LayoutLength
  minHeight?: LayoutLength
  maxHeight?: LayoutLength
  aspectRatio?: number

  margin?: MarginLength
  marginTop?: MarginLength
  marginRight?: MarginLength
  marginBottom?: MarginLength
  marginLeft?: MarginLength
  marginHorizontal?: MarginLength
  marginVertical?: MarginLength

  padding?: LayoutLength
  paddingTop?: LayoutLength
  paddingRight?: LayoutLength
  paddingBottom?: LayoutLength
  paddingLeft?: LayoutLength
  paddingHorizontal?: LayoutLength
  paddingVertical?: LayoutLength

  overflow?: Overflow
  borderWidth?: number
}

export type Corner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'
export type CornerCurve = 'circular' | 'continuous'

export interface GradientPoint {
  x: number
  y: number
}

export interface LinearGradientBackground {
  type: 'linear-gradient'
  colors: ColorValue[]
  locations?: number[]
  start?: GradientPoint
  end?: GradientPoint
}

export interface BoxShadow {
  offsetX: number
  offsetY: number
  blurRadius?: number
  spreadDistance?: number
  color: ColorValue
  inset?: boolean
}

export interface SharedStyleProps {
  background?: ColorValue
  opacity?: number
  borderColor?: ColorValue
  cornerRadius?: number
  maskedCorners?: Corner[]
  cornerCurve?: CornerCurve
  translateX?: number
  translateY?: number
  translateZ?: number
  scale?: number
  scaleX?: number
  scaleY?: number
  scaleZ?: number
  rotate?: number
}

export interface StyleProps extends Omit<SharedStyleProps, 'background'> {
  background?: ColorValue | LinearGradientBackground
  boxShadow?: readonly BoxShadow[]
}

export class TapGestureRecognizer {
  numberOfTapsRequired = 1
  numberOfTouchesRequired = 1
  onTap?: () => void
  onStateChanged?: (
    state: 'possible' | 'began' | 'changed' | 'ended' | 'cancelled' | 'failed',
  ) => void

  trigger(): void {
    this.onTap?.()
  }
}

export interface BaseViewProps {
  layout?: LayoutStyleProps
  gestureRecognizers?: TapGestureRecognizer[]
  isUserInteractionEnabled?: boolean
  testID?: string
}

export interface ViewProps extends BaseViewProps {
  style?: StyleProps
  androidBoxShadowRenderer?: 'renderEffect'
  children?: ReactNode
}

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'
export type TextAlign = 'start' | 'center' | 'end' | 'justify'
export type EllipsizeMode = 'tail' | 'clip'

/** `label` is the default and supports any line limit. */
interface LabelRendererProps {
  iosRenderer?: 'label'
  numberOfLines?: number
}

/** Draws one line on iOS, at a lower cost than `label`. Fixed once the `Text` mounts. */
interface CoreTextRendererProps {
  iosRenderer: 'core-text'
  numberOfLines: 1
}

export type TextProps = BaseViewProps & {
  style?: SharedStyleProps
  color?: ColorValue
  fontSize?: number
  fontWeight?: FontWeight
  lineHeight?: number
  textAlign?: TextAlign
  ellipsizeMode?: EllipsizeMode
  font?: string
  children?: string | string[]
} & (LabelRendererProps | CoreTextRendererProps)

export interface TextInputChange {
  text: string
}

export interface TextInputProps extends BaseViewProps {
  style?: SharedStyleProps
  placeholder?: string
  defaultValue?: string
  multiline?: boolean
  onTextChanged?: (change: TextInputChange) => void
  onBeforeTextChange?: (change: TextInputChange) => boolean
}

export type ImageResizeMode = 'cover' | 'contain' | 'center' | 'stretch'

export interface ImageProps extends BaseViewProps {
  style?: SharedStyleProps
  image?: unknown
  resizeMode?: ImageResizeMode
  androidEnableHardwareBitmap?: boolean
}

export interface ScrollEvent {
  contentOffset: { x: number; y: number }
}

export interface ScrollViewProps extends BaseViewProps {
  style?: SharedStyleProps
  showsVerticalScrollIndicator?: boolean
  showsHorizontalScrollIndicator?: boolean
  onScroll?: (event: ScrollEvent) => void
  children?: ReactNode
}

export type ColorScheme = 'light' | 'dark' | undefined

export interface SafeAreaInsets {
  top: number
  right: number
  bottom: number
  left: number
}

let mockColorScheme: ColorScheme = 'light'
let mockSafeAreaInsets: SafeAreaInsets = { top: 47, right: 0, bottom: 34, left: 0 }

export function __setMockColorScheme(scheme: ColorScheme): void {
  mockColorScheme = scheme
}

export function __setMockSafeAreaInsets(insets: SafeAreaInsets): void {
  mockSafeAreaInsets = insets
}

export function __resetMockState(): void {
  mockColorScheme = 'light'
  mockSafeAreaInsets = { top: 47, right: 0, bottom: 34, left: 0 }
}

export function useColorScheme(): ColorScheme {
  return mockColorScheme
}

export function useSafeAreaInsets(): SafeAreaInsets {
  return mockSafeAreaInsets
}

export function View(props: ViewProps) {
  return createElement('nitro-view', props, props.children)
}

export function Text(props: TextProps) {
  // The mock host only records props; React's overloads cannot take the renderer union.
  return createElement('nitro-text', props as Record<string, unknown>, props.children)
}

export function TextInput(props: TextInputProps) {
  return createElement('nitro-text-input', props)
}

export function Image(props: ImageProps) {
  return createElement('nitro-image', props)
}

export function ScrollView(props: ScrollViewProps) {
  return createElement('nitro-scroll-view', props, props.children)
}
