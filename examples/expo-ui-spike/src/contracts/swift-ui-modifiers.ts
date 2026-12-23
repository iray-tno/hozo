// Verbatim TypeScript modifier contracts extracted from `@expo/ui@58.2.0`
// (`build/swift-ui/modifiers/index.d.ts`, `background.d.ts`, `shapeStyle.d.ts`,
// `shapes/index.d.ts`, `types.d.ts`) paired with JSON `ModifierConfig` factories.

import type { ColorValue } from './react-native.ts'

export interface ModifierConfig {
  $type: string
  $scope?: string
  [key: string]: unknown
}

export type NamedColor =
  | 'primary'
  | 'secondary'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'white'
  | 'gray'
  | 'black'
  | 'clear'
  | 'mint'
  | 'teal'
  | 'cyan'
  | 'indigo'
  | 'brown'

export type Color = string | ColorValue | NamedColor

export type ShapeStyle =
  | Color
  | { type: 'color'; color: Color }
  | {
      type: 'hierarchical'
      style: 'primary' | 'secondary' | 'tertiary' | 'quaternary' | 'quinary'
    }
  | {
      type: 'material'
      material: 'ultraThin' | 'thin' | 'regular' | 'thick' | 'ultraThick' | 'bar'
    }
  | {
      type: 'linearGradient'
      colors: Color[]
      startPoint: { x: number; y: number }
      endPoint: { x: number; y: number }
    }
  | {
      type: 'radialGradient'
      colors: Color[]
      center: { x: number; y: number }
      startRadius: number
      endRadius: number
    }
  | {
      type: 'angularGradient'
      colors: Color[]
      center: { x: number; y: number }
    }

export type FrameAlignment =
  | 'center'
  | 'leading'
  | 'trailing'
  | 'top'
  | 'bottom'
  | 'topLeading'
  | 'topTrailing'
  | 'bottomLeading'
  | 'bottomTrailing'

export type StrokeStyle = {
  lineWidth?: number
  lineCap?: 'butt' | 'round' | 'square'
  lineJoin?: 'miter' | 'round' | 'bevel'
  miterLimit?: number
  dash?: number[]
  dashPhase?: number
}

export type BorderParams =
  | { content: ShapeStyle; width?: number }
  | { color: Color; width?: number }

export type LinePattern = 'solid' | 'dash' | 'dot' | 'dashDot' | 'dashDotDot'

export type AccessibilityTrait =
  | 'isButton'
  | 'isHeader'
  | 'isImage'
  | 'isSelected'
  | 'isLink'
  | 'isModal'
  | 'isSummaryElement'
  | 'updatesFrequently'
  | 'startsMediaSession'
  | 'allowsDirectInteraction'
  | 'causesPageTurn'
  | 'isToggle'
  | 'playsSound'
  | 'isStaticText'
  | 'isSearchField'
  | 'isKeyboardKey'
  | 'isTabBar'

export const shapes = {
  roundedRectangle: (params: {
    cornerRadius?: number
    roundedCornerStyle?: 'continuous' | 'circular'
    cornerSize?: { width: number; height: number }
  }) => ({
    shape: 'roundedRectangle' as const,
    cornerRadius: params.cornerRadius,
    roundedCornerStyle: params.roundedCornerStyle,
    cornerSize: params.cornerSize,
  }),
  capsule: (params?: { roundedCornerStyle?: 'continuous' | 'circular' }) => ({
    shape: 'capsule' as const,
    roundedCornerStyle: params?.roundedCornerStyle,
  }),
  rectangle: () => ({ shape: 'rectangle' as const }),
  ellipse: () => ({ shape: 'ellipse' as const }),
  circle: () => ({ shape: 'circle' as const }),
  containerRelativeShape: () => ({ shape: 'containerRelativeShape' as const }),
}

export type Shape =
  | ReturnType<typeof shapes.roundedRectangle>
  | ReturnType<typeof shapes.capsule>
  | ReturnType<typeof shapes.rectangle>
  | ReturnType<typeof shapes.ellipse>
  | ReturnType<typeof shapes.circle>
  | ReturnType<typeof shapes.containerRelativeShape>

export type BackgroundOptions = {
  ignoresSafeAreaEdges?:
    | 'all'
    | 'top'
    | 'bottom'
    | 'leading'
    | 'trailing'
    | 'horizontal'
    | 'vertical'
}

function mod($type: string, params: Record<string, unknown> = {}): ModifierConfig {
  return { $type, ...params }
}

export function background(style: ShapeStyle, options?: BackgroundOptions): ModifierConfig
export function background(style: ShapeStyle, shape?: Shape): ModifierConfig
export function background(style: ShapeStyle, second?: BackgroundOptions | Shape): ModifierConfig {
  return mod('background', { style, second })
}

export const foregroundStyle = (style: ShapeStyle): ModifierConfig =>
  mod('foregroundStyle', { style })

export const padding = (params?: {
  top?: number | 'default'
  bottom?: number | 'default'
  leading?: number | 'default'
  trailing?: number | 'default'
  horizontal?: number | 'default'
  vertical?: number | 'default'
  all?: number | 'default'
}): ModifierConfig => mod('padding', params ?? {})

export function frame(params: {
  width?: number
  height?: number
  alignment?: FrameAlignment
}): ModifierConfig
export function frame(params: {
  minWidth?: number
  idealWidth?: number
  maxWidth?: number
  minHeight?: number
  idealHeight?: number
  maxHeight?: number
  alignment?: FrameAlignment
}): ModifierConfig
export function frame(params: Record<string, unknown>): ModifierConfig {
  return mod('frame', params)
}

export const aspectRatio = (params: {
  ratio?: number
  contentMode?: 'fit' | 'fill'
}): ModifierConfig => mod('aspectRatio', params)

export const cornerRadius = (radius: number): ModifierConfig => mod('cornerRadius', { radius })

export const clipShape = (
  shape:
    | 'rectangle'
    | 'circle'
    | 'capsule'
    | 'ellipse'
    | 'roundedRectangle'
    | 'containerRelativeShape',
  cornerRadiusValue?: number,
): ModifierConfig => mod('clipShape', { shape, cornerRadius: cornerRadiusValue })

export const clipped = (value?: boolean): ModifierConfig =>
  mod('clipped', { clipped: value ?? true })

export const border = (params: BorderParams): ModifierConfig => mod('border', params)

export const strokeBorder = (params: {
  content?: ShapeStyle
  color?: Color
  style?: StrokeStyle
  antialiased?: boolean
  shape?:
    | 'rectangle'
    | 'circle'
    | 'capsule'
    | 'ellipse'
    | 'roundedRectangle'
    | 'containerRelativeShape'
  cornerRadius?: number
}): ModifierConfig => mod('strokeBorder', params)

export const shadow = (params: {
  radius: number
  x?: number
  y?: number
  color?: Color
}): ModifierConfig => mod('shadow', params)

export const opacity = (value: number): ModifierConfig => mod('opacity', { value })
export const offset = (params: { x?: number; y?: number }): ModifierConfig => mod('offset', params)
export const scaleEffect = (scale: number | { x: number; y: number }): ModifierConfig =>
  mod('scaleEffect', { scale })
export const rotationEffect = (angle: number): ModifierConfig => mod('rotationEffect', { angle })
export const zIndex = (index: number): ModifierConfig => mod('zIndex', { index })
export const hidden = (value?: boolean): ModifierConfig => mod('hidden', { hidden: value ?? true })
export const disabled = (value?: boolean): ModifierConfig =>
  mod('disabled', { disabled: value ?? true })

export const blur = (radius: number): ModifierConfig => mod('blur', { radius })
export const brightness = (amount: number): ModifierConfig => mod('brightness', { amount })
export const contrast = (amount: number): ModifierConfig => mod('contrast', { amount })
export const saturation = (amount: number): ModifierConfig => mod('saturation', { amount })
export const hueRotation = (angle: number): ModifierConfig => mod('hueRotation', { angle })
export const grayscale = (amount: number): ModifierConfig => mod('grayscale', { amount })
export const colorInvert = (inverted?: boolean): ModifierConfig =>
  mod('colorInvert', { inverted: inverted ?? true })

export const font = (params: {
  family?: string
  size?: number
  weight?:
    | 'ultraLight'
    | 'thin'
    | 'light'
    | 'regular'
    | 'medium'
    | 'semibold'
    | 'bold'
    | 'heavy'
    | 'black'
  design?: 'default' | 'rounded' | 'serif' | 'monospaced'
  textStyle?:
    | 'largeTitle'
    | 'title'
    | 'title2'
    | 'title3'
    | 'headline'
    | 'subheadline'
    | 'body'
    | 'callout'
    | 'footnote'
    | 'caption'
    | 'caption2'
  smallCaps?: boolean
  leading?: 'standard' | 'tight' | 'loose'
}): ModifierConfig => mod('font', params)

export const bold = (): ModifierConfig => mod('bold')
export const italic = (): ModifierConfig => mod('italic')
export const monospacedDigit = (): ModifierConfig => mod('monospacedDigit')
export const kerning = (value?: number): ModifierConfig => mod('kerning', { value })
export const lineSpacing = (value: number): ModifierConfig => mod('lineSpacing', { value })
export const lineHeight = (value: number): ModifierConfig => mod('lineHeight', { value })
export const multilineTextAlignment = (
  alignment: 'center' | 'leading' | 'trailing',
): ModifierConfig => mod('multilineTextAlignment', { alignment })
export const textCase = (value: 'lowercase' | 'uppercase'): ModifierConfig =>
  mod('textCase', { value })
export const underline = (params: {
  isActive: boolean
  pattern: LinePattern
  color?: Color
}): ModifierConfig => mod('underline', params)
export const strikethrough = (params: {
  isActive: boolean
  pattern: LinePattern
  color?: Color
}): ModifierConfig => mod('strikethrough', params)

export function lineLimit(): ModifierConfig
export function lineLimit(limit: number, options?: { reservesSpace?: boolean }): ModifierConfig
export function lineLimit(range: { min: number; max: number }): ModifierConfig
export function lineLimit(arg?: unknown, options?: unknown): ModifierConfig {
  return mod('lineLimit', { arg, options })
}

export const truncationMode = (mode: 'head' | 'middle' | 'tail'): ModifierConfig =>
  mod('truncationMode', { mode })
export const textSelection = (value: boolean): ModifierConfig => mod('textSelection', { value })

export const buttonStyle = (
  style:
    | 'automatic'
    | 'bordered'
    | 'borderedProminent'
    | 'borderless'
    | 'glass'
    | 'glassProminent'
    | 'plain',
): ModifierConfig => mod('buttonStyle', { style })

export const contentShape = (shape: Shape): ModifierConfig => mod('contentShape', { shape })
export const onTapGesture = (handler: () => void): ModifierConfig =>
  mod('onTapGesture', { handler })
export const resizable = (
  capInsets?: { top?: number; bottom?: number; leading?: number; trailing?: number },
  resizingMode?: 'stretch' | 'tile',
): ModifierConfig => mod('resizable', { capInsets, resizingMode })

export const scrollIndicators = (
  visibility: 'automatic' | 'visible' | 'hidden' | 'never',
  axes?: 'vertical' | 'horizontal' | 'both',
): ModifierConfig => mod('scrollIndicators', { visibility, axes })

export const autocorrectionDisabled = (value?: boolean): ModifierConfig =>
  mod('autocorrectionDisabled', { disabled: value ?? true })

export const keyboardType = (
  type:
    | 'default'
    | 'email-address'
    | 'numeric'
    | 'phone-pad'
    | 'ascii-capable'
    | 'numbers-and-punctuation'
    | 'url'
    | 'name-phone-pad'
    | 'decimal-pad'
    | 'twitter'
    | 'web-search'
    | 'ascii-capable-number-pad',
): ModifierConfig => mod('keyboardType', { keyboardType: type })

export const accessibilityLabel = (label: string): ModifierConfig =>
  mod('accessibilityLabel', { label })
export const accessibilityHint = (hint: string): ModifierConfig =>
  mod('accessibilityHint', { hint })
export const accessibilityValue = (value: string): ModifierConfig =>
  mod('accessibilityValue', { value })
export const accessibilityHidden = (value?: boolean): ModifierConfig =>
  mod('accessibilityHidden', { hidden: value ?? true })
export const accessibilityElement = (children?: 'ignore' | 'combine' | 'contain'): ModifierConfig =>
  mod('accessibilityElement', { children })
export const accessibilityAddTraits = (traits: AccessibilityTrait[]): ModifierConfig =>
  mod('accessibilityAddTraits', { traits })

export type ViewModifier = ModifierConfig
