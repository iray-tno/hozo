// Verbatim TypeScript component contracts extracted from `@expo/ui@58.2.1`
// (`build/jetpack-compose/{Host,RNHostView,Row,Box,Text,Switch,Slider,DatePicker,
// ModalBottomSheet,DropdownMenu,ExposedDropdownMenuBox}`) paired with
// deterministic mock React host elements for Node verification.

import { createElement, type ReactElement, type ReactNode, type Ref } from 'react'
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

export interface HostProps extends PrimitiveBaseProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  fitContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  colorScheme?: ColorSchemeName
  seedColor?: ColorValue
  layoutDirection?: 'leftToRight' | 'rightToLeft'
  children: ReactNode
  style?: StyleProp<ViewStyle>
}

export interface RNHostProps extends PrimitiveBaseProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  onLayout?: (event: LayoutChangeEvent) => void
  children: ReactElement
  modifiers?: ModifierConfig[]
}

export interface RowProps extends PrimitiveBaseProps {
  children?: ReactNode
  horizontalArrangement?: HorizontalArrangement
  verticalAlignment?: VerticalAlignment
}

export interface BoxProps extends PrimitiveBaseProps {
  children?: ReactNode
  contentAlignment?: ContentAlignment
}

export interface TextProps {
  children?: ReactNode
  color?: ColorValue
  modifiers?: ModifierConfig[]
}

export interface SwitchProps {
  value: boolean
  enabled?: boolean
  onCheckedChange?: (value: boolean) => void
  modifiers?: ModifierConfig[]
  children?: ReactNode
}

export interface SliderProps {
  value?: number
  steps?: number
  min?: number
  max?: number
  lowerLimit?: number
  upperLimit?: number
  enabled?: boolean
  onValueChange?: (value: number) => void
  onValueChangeFinished?: () => void
  modifiers?: ModifierConfig[]
  children?: ReactNode
}

export interface VerticalSliderProps extends SliderProps {
  reverseDirection?: boolean
}

export type AndroidVariant = 'picker' | 'input'

export interface DatePickerDialogProps {
  initialDate?: string | null
  variant?: AndroidVariant
  showVariantToggle?: boolean
  showTitle?: boolean
  showHeadline?: boolean
  confirmButtonLabel?: string
  dismissButtonLabel?: string
  color?: ColorValue
  selectableDates?: {
    start?: Date
    end?: Date
  }
  onDateSelected?: (date: Date) => void
  onDismissRequest: () => void
}

export type ModalBottomSheetRef = {
  hide: () => Promise<void>
  expand: () => Promise<void>
  partialExpand: () => Promise<void>
}

export type ModalBottomSheetProperties = {
  shouldDismissOnBackPress?: boolean
  shouldDismissOnClickOutside?: boolean
}

export interface ModalBottomSheetProps {
  children: ReactNode
  ref?: Ref<ModalBottomSheetRef>
  onDismissRequest: () => void
  skipPartiallyExpanded?: boolean
  initialFullyExpanded?: boolean
  containerColor?: ColorValue
  contentColor?: ColorValue
  scrimColor?: ColorValue
  showDragHandle?: boolean
  sheetGesturesEnabled?: boolean
  properties?: ModalBottomSheetProperties
  modifiers?: ModifierConfig[]
}

export interface DropdownMenuProps {
  children: ReactNode
  expanded?: boolean
  onDismissRequest?: () => void
  color?: ColorValue
  cornerRadius?: number
  shadowElevation?: number
  style?: StyleProp<ViewStyle>
  modifiers?: ModifierConfig[]
}

export interface DropdownMenuItemProps {
  enabled?: boolean
  modifiers?: ModifierConfig[]
  onClick?: () => void
  children?: ReactNode
}

export interface ExposedDropdownMenuBoxProps {
  expanded: boolean
  onExpandedChange?: (expanded: boolean) => void
  modifiers?: ModifierConfig[]
  children?: ReactNode
}

export interface ExposedDropdownMenuProps {
  expanded: boolean
  onDismissRequest?: () => void
  containerColor?: ColorValue
  modifiers?: ModifierConfig[]
  children?: ReactNode
}

export function Host(props: HostProps) {
  return createElement('expo-compose-host', props, props.children)
}

export function RNHostView(props: RNHostProps) {
  return createElement('expo-compose-rn-host-view', props, props.children)
}

export function Row(props: RowProps) {
  return createElement('expo-compose-row', props, props.children)
}

export function Box(props: BoxProps) {
  return createElement('expo-compose-box', props, props.children)
}

export function Text(props: TextProps) {
  return createElement('expo-compose-text', props, props.children)
}

export function Switch(props: SwitchProps) {
  return createElement('expo-compose-switch', props, props.children)
}

export function Slider(props: SliderProps) {
  return createElement('expo-compose-slider', props, props.children)
}

export function VerticalSlider(props: VerticalSliderProps) {
  return createElement('expo-compose-vertical-slider', props, props.children)
}

export function DatePickerDialog(props: DatePickerDialogProps) {
  return createElement('expo-compose-date-picker-dialog', props)
}

export function ModalBottomSheet(props: ModalBottomSheetProps) {
  return createElement('expo-compose-modal-bottom-sheet', props, props.children)
}

function DropdownMenuImpl(props: DropdownMenuProps) {
  return createElement('expo-compose-dropdown-menu', props, props.children)
}

function DropdownMenuTrigger(props: { children: ReactNode }) {
  return createElement('expo-compose-dropdown-menu-trigger', props, props.children)
}

function DropdownMenuItems(props: { children: ReactNode }) {
  return createElement('expo-compose-dropdown-menu-items', props, props.children)
}

export const DropdownMenu = Object.assign(DropdownMenuImpl, {
  Trigger: DropdownMenuTrigger,
  Items: DropdownMenuItems,
})

function DropdownMenuItemImpl(props: DropdownMenuItemProps) {
  return createElement('expo-compose-dropdown-menu-item', props, props.children)
}

function DropdownMenuItemText(props: { children: ReactNode }) {
  return createElement('expo-compose-dropdown-menu-item-text', props, props.children)
}

export const DropdownMenuItem = Object.assign(DropdownMenuItemImpl, {
  Text: DropdownMenuItemText,
})

export function ExposedDropdownMenuBox(props: ExposedDropdownMenuBoxProps) {
  return createElement('expo-compose-exposed-dropdown-menu-box', props, props.children)
}

export function ExposedDropdownMenu(props: ExposedDropdownMenuProps) {
  return createElement('expo-compose-exposed-dropdown-menu', props, props.children)
}
