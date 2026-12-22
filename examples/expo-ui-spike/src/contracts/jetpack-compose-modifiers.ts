// Verbatim TypeScript modifier contracts extracted from `@expo/ui@58.2.0`
// (`build/jetpack-compose/modifiers/index.d.ts`) paired with JSON `ModifierConfig` factories.

import type { ColorValue } from './react-native.ts'

export interface ModifierConfig {
  $type: string
  $scope?: string
  [key: string]: unknown
}

export type ExpoModifier = ModifierConfig

export type Alignment =
  | 'topStart'
  | 'topCenter'
  | 'topEnd'
  | 'centerStart'
  | 'center'
  | 'centerEnd'
  | 'bottomStart'
  | 'bottomCenter'
  | 'bottomEnd'
  | 'top'
  | 'centerVertically'
  | 'bottom'
  | 'start'
  | 'centerHorizontally'
  | 'end'

export const IntrinsicSize = {
  Min: 'min',
  Max: 'max',
} as const
export type IntrinsicSize = (typeof IntrinsicSize)[keyof typeof IntrinsicSize]

export type CornerRadii = {
  topStart?: number
  topEnd?: number
  bottomStart?: number
  bottomEnd?: number
}

export type BuiltinShape =
  | { type: 'rectangle' }
  | { type: 'circle' }
  | {
      type: 'roundedCorner'
      radius?: number
      topStart?: number
      topEnd?: number
      bottomStart?: number
      bottomEnd?: number
    }
  | {
      type: 'cutCorner'
      radius?: number
      topStart?: number
      topEnd?: number
      bottomStart?: number
      bottomEnd?: number
    }

export const Shapes = {
  Rectangle: { type: 'rectangle' } as BuiltinShape,
  Circle: { type: 'circle' } as BuiltinShape,
  RoundedCorner: (params: number | CornerRadii): BuiltinShape =>
    typeof params === 'number'
      ? { type: 'roundedCorner', radius: params }
      : { type: 'roundedCorner', ...params },
  CutCorner: (params: number | CornerRadii): BuiltinShape =>
    typeof params === 'number'
      ? { type: 'cutCorner', radius: params }
      : { type: 'cutCorner', ...params },
}

export type ShadowConfig = {
  radius?: number
  spread?: number
  color?: ColorValue
  offsetX?: number
  offsetY?: number
  alpha?: number
}

export type SemanticsConfig = {
  contentType?: string
  contentDescription?: string
}

function mod($type: string, params: Record<string, unknown> = {}): ModifierConfig {
  return { $type, ...params }
}

export const paddingAll = (all: number): ModifierConfig => mod('paddingAll', { all })
export const padding = (start: number, top: number, end: number, bottom: number): ModifierConfig =>
  mod('padding', { start, top, end, bottom })

export const size = (widthValue: number, heightValue: number): ModifierConfig =>
  mod('size', { width: widthValue, height: heightValue })
export const fillMaxSize = (fraction?: number): ModifierConfig => mod('fillMaxSize', { fraction })
export const fillMaxWidth = (fraction?: number): ModifierConfig => mod('fillMaxWidth', { fraction })
export const fillMaxHeight = (fraction?: number): ModifierConfig =>
  mod('fillMaxHeight', { fraction })
export const width = (value: number | IntrinsicSize): ModifierConfig => mod('width', { value })
export const height = (value: number): ModifierConfig => mod('height', { value })
export const defaultMinSize = (options: {
  minWidth?: number
  minHeight?: number
}): ModifierConfig => mod('defaultMinSize', options)
export const wrapContentWidth = (
  alignment?: 'start' | 'centerHorizontally' | 'end',
): ModifierConfig => mod('wrapContentWidth', { alignment })
export const wrapContentHeight = (
  alignment?: 'top' | 'centerVertically' | 'bottom',
): ModifierConfig => mod('wrapContentHeight', { alignment })

export const offset = (x: number, y: number): ModifierConfig => mod('offset', { x, y })
export const background = (color: ColorValue): ModifierConfig => mod('background', { color })
export const border = (borderWidth: number, borderColor: ColorValue): ModifierConfig =>
  mod('border', { borderWidth, borderColor })
export const shadow = (elevation: number): ModifierConfig => mod('shadow', { elevation })
export const dropShadow = (shape: BuiltinShape, config?: ShadowConfig): ModifierConfig =>
  mod('dropShadow', { shape, ...config })
export const innerShadow = (shape: BuiltinShape, config?: ShadowConfig): ModifierConfig =>
  mod('innerShadow', { shape, ...config })
export const alpha = (value: number): ModifierConfig => mod('alpha', { alpha: value })
export const blur = (radius: number): ModifierConfig => mod('blur', { radius })
export const rotate = (degrees: number): ModifierConfig => mod('rotate', { degrees })
export const graphicsLayer = (params: {
  rotationX?: number
  rotationY?: number
  rotationZ?: number
  scaleX?: number
  scaleY?: number
  alpha?: number
  translationX?: number
  translationY?: number
  cameraDistance?: number
  shadowElevation?: number
  transformOriginX?: number
  transformOriginY?: number
  clip?: boolean
  shape?: BuiltinShape
  ambientShadowColor?: ColorValue
  spotShadowColor?: ColorValue
  compositingStrategy?: 'auto' | 'offscreen' | 'modulate'
}): ModifierConfig => mod('graphicsLayer', params)

export const zIndex = (index: number): ModifierConfig => mod('zIndex', { index })
export const weight = (value: number): ModifierConfig => mod('weight', { weight: value })
export const align = (alignment: Alignment): ModifierConfig => mod('align', { alignment })
export const matchParentSize = (): ModifierConfig => mod('matchParentSize')
export const clickable = (
  handler: () => void,
  options?: { indication?: boolean },
): ModifierConfig => mod('clickable', { handler, ...options })
export const testID = (tag: string): ModifierConfig => mod('testID', { tag })
export const semantics = (params: SemanticsConfig): ModifierConfig => mod('semantics', params)
export const clip = (shape: BuiltinShape): ModifierConfig => mod('clip', { shape })
export const verticalScroll = (): ModifierConfig => mod('verticalScroll')
export const horizontalScroll = (): ModifierConfig => mod('horizontalScroll')
