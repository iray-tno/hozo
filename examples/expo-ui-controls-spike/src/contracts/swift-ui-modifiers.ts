// Verbatim TypeScript modifier contracts extracted from `@expo/ui@58.2.1`
// (`build/swift-ui/modifiers/{index,datePickerStyle,pickerStyle,presentationModifiers,tag}.d.ts`)
// paired with deterministic `ModifierConfig` factories for Node tests.

export interface ModifierConfig {
  $type: string
  [key: string]: unknown
}

export type ViewModifier = ModifierConfig

export type DatePickerStyleType = 'automatic' | 'compact' | 'graphical' | 'wheel'

export type PickerStyleType =
  | 'automatic'
  | 'inline'
  | 'menu'
  | 'navigationLink'
  | 'palette'
  | 'segmented'
  | 'wheel'

export type PresentationDetent = 'medium' | 'large' | { fraction: number } | { height: number }

export const disabled = (isDisabled = true): ModifierConfig => ({
  $type: 'disabled',
  disabled: isDisabled,
})

export const toggleStyle = (style: 'automatic' | 'switch' | 'button'): ModifierConfig => ({
  $type: 'toggleStyle',
  style,
})

export const labelsHidden = (): ModifierConfig => ({
  $type: 'labelsHidden',
})

export const datePickerStyle = (style: DatePickerStyleType): ModifierConfig => ({
  $type: 'datePickerStyle',
  style,
})

export const pickerStyle = (style: PickerStyleType): ModifierConfig => ({
  $type: 'pickerStyle',
  style,
})

export const tag = (value: string | number): ModifierConfig => ({
  $type: 'tag',
  tag: value,
})

export const buttonStyle = (
  style:
    | 'automatic'
    | 'bordered'
    | 'borderedProminent'
    | 'borderless'
    | 'glass'
    | 'glassProminent'
    | 'plain',
): ModifierConfig => ({
  $type: 'buttonStyle',
  style,
})

export const menuStyle = (style: 'automatic' | 'button'): ModifierConfig => ({
  $type: 'menuStyle',
  style,
})

export const menuIndicator = (visibility: 'automatic' | 'visible' | 'hidden'): ModifierConfig => ({
  $type: 'menuIndicator',
  visibility,
})

export const presentationDetents = (
  detents: PresentationDetent[],
  options?: {
    selection?: PresentationDetent
    onSelectionChange?: (detent: PresentationDetent) => void
  },
): ModifierConfig => ({
  $type: 'presentationDetents',
  detents,
  ...options,
})

export const presentationDragIndicator = (
  visibility: 'automatic' | 'visible' | 'hidden',
): ModifierConfig => ({
  $type: 'presentationDragIndicator',
  visibility,
})

export const interactiveDismissDisabled = (isDisabled = true): ModifierConfig => ({
  $type: 'interactiveDismissDisabled',
  isDisabled,
})

export const accessibilityLabel = (label: string): ModifierConfig => ({
  $type: 'accessibilityLabel',
  label,
})

export const accessibilityValue = (value: string): ModifierConfig => ({
  $type: 'accessibilityValue',
  value,
})

export const accessibilityHint = (hint: string): ModifierConfig => ({
  $type: 'accessibilityHint',
  hint,
})
