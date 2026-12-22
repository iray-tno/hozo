// Verbatim TypeScript component contracts extracted from `@expo/ui@58.2.1`
// (`build/swift-ui/{Host,RNHostView,Group,Text,Button,Toggle,Slider,DatePicker,
// BottomSheet,Menu,Picker}`) paired with deterministic mock React host elements
// for Node verification.

import { createElement, type ReactElement, type ReactNode } from 'react'
import type { ColorValue, LayoutChangeEvent, StyleProp, ViewStyle } from './react-native.ts'
import type { ViewModifier } from './swift-ui-modifiers.ts'

export interface CommonViewModifierProps {
  testID?: string
  modifiers?: ViewModifier[]
}

export interface HostProps extends CommonViewModifierProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  fitContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  colorScheme?: 'light' | 'dark'
  seedColor?: ColorValue
  layoutDirection?: 'leftToRight' | 'rightToLeft'
  children: ReactNode
  style?: StyleProp<ViewStyle>
}

export interface RNHostViewProps {
  matchContents?: boolean | { vertical?: boolean; horizontal?: boolean }
  onLayout?: (event: LayoutChangeEvent) => void
  children: ReactElement
}

export interface GroupProps extends CommonViewModifierProps {
  children: ReactNode
}

export interface TextProps extends CommonViewModifierProps {
  children?: ReactNode
}

export type ButtonRole = 'default' | 'cancel' | 'destructive' | 'close'

export interface ButtonProps extends CommonViewModifierProps {
  onPress?: () => void
  systemImage?: string
  role?: ButtonRole
  label?: string
  children?: ReactElement | ReactElement[]
}

export interface ToggleProps extends CommonViewModifierProps {
  isOn?: boolean
  label?: string
  systemImage?: string
  onIsOnChange?: (isOn: boolean) => void
  children?: ReactNode
}

export interface SliderProps extends CommonViewModifierProps {
  value?: number
  step?: number
  min?: number
  max?: number
  lowerLimit?: number
  upperLimit?: number
  label?: ReactNode
  minimumValueLabel?: ReactNode
  maximumValueLabel?: ReactNode
  onValueChange?: (value: number) => void
  onEditingChanged?: (isEditing: boolean) => void
}

export type DatePickerComponent = 'date' | 'hourAndMinute'

export type DateRange = {
  start?: Date
  end?: Date
}

export interface DatePickerProps extends CommonViewModifierProps {
  title?: string
  selection?: Date
  range?: DateRange
  displayedComponents?: DatePickerComponent[]
  onDateChange?: (date: Date) => void
  children?: ReactNode
}

export interface BottomSheetProps extends CommonViewModifierProps {
  children: ReactNode
  anchor?: ReactNode
  presentationBackground?: ReactNode
  isPresented: boolean
  onIsPresentedChange: (isPresented: boolean) => void
  onDismiss?: () => void
  fitToContents?: boolean
}

export interface MenuProps extends CommonViewModifierProps {
  label: string | ReactNode
  systemImage?: string
  onPrimaryAction?: () => void
  children: ReactNode
}

type SelectionValueType = string | number | null

export type PickerProps<T extends SelectionValueType = string> = {
  systemImage?: string
  label?: string | ReactNode
  selection?: T
  onSelectionChange?: (selection: T) => void
  children?: ReactNode
} & CommonViewModifierProps

export function Host(props: HostProps) {
  return createElement('expo-swift-host', props, props.children)
}

export function RNHostView(props: RNHostViewProps) {
  return createElement('expo-swift-rn-host-view', props, props.children)
}

export function Group(props: GroupProps) {
  return createElement('expo-swift-group', props, props.children)
}

export function Text(props: TextProps) {
  return createElement('expo-swift-text', props, props.children)
}

export function Button(props: ButtonProps) {
  return createElement('expo-swift-button', props, props.children)
}

export function Toggle(props: ToggleProps) {
  return createElement('expo-swift-toggle', props, props.children)
}

export function Slider(props: SliderProps) {
  return createElement('expo-swift-slider', props)
}

export function DatePicker(props: DatePickerProps) {
  return createElement('expo-swift-date-picker', props, props.children)
}

export function BottomSheet(props: BottomSheetProps) {
  return createElement('expo-swift-bottom-sheet', props, props.children)
}

export function Menu(props: MenuProps) {
  return createElement('expo-swift-menu', props, props.children)
}

export function Picker<T extends SelectionValueType>(props: PickerProps<T>) {
  return createElement('expo-swift-picker', props, props.children)
}
