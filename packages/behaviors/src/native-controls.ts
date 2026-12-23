// Opt-in registration seam for platform-native controls on React Native
// (#2529 Track A-2, docs/decisions/006-shipping-native-code.md).
//
// Core packages (`@hozo/behaviors`, `@hozo/patterns`, `@hozo/form`, `@hozo/ui`,
// `@hozo/core`) never import or `require()` an optional native UI library such
// as `@expo/ui`: Metro resolves `require()` at bundle time (decision 006,
// amendment 1). Instead, an application wraps its tree in
// `HozoNativeControlsProvider` with an adapter it chose to install.
//
// Platform-neutral on purpose: one file imported by Web and Native entry points
// so shared application code wraps its root once and compiles for both
// platforms. Web controls never read this context and keep rendering pure
// semantic HTML/ARIA; on React Native, any omitted slot or any renderer that
// returns `null` / `undefined` falls back transparently to Hozo's built-in
// accessible React Native implementation.

import { createContext, createElement, type ReactNode, useContext, useMemo } from 'react'

/** Calendar date shape shared with `@hozo/form`'s `CalendarDate` without a circular import. */
export interface HozoNativeControlDate {
  readonly year: number
  readonly month: number
  readonly day: number
}

export interface HozoNativeSwitchProps {
  readonly checked: boolean
  readonly onCheckedChange: (checked: boolean) => void
  readonly disabled: boolean
  readonly accessibilityLabel?: string
  /** Set when the caller passed a plain string child; `undefined` for custom JSX children. */
  readonly label?: string
  readonly children?: ReactNode
  readonly className?: string
  readonly style?: unknown
}

export interface HozoNativeSliderProps {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  readonly orientation: 'horizontal' | 'vertical'
  readonly disabled: boolean
  readonly accessibilityLabel?: string
  readonly valueText?: (value: number) => string
  readonly onValueChange: (value: number) => void
  readonly onValueCommit?: (value: number) => void
  readonly className?: string
  readonly style?: unknown
}

export interface HozoNativeDatePickerProps {
  readonly value: HozoNativeControlDate | null
  readonly onChange: (date: HozoNativeControlDate) => void
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly min?: HozoNativeControlDate
  readonly max?: HozoNativeControlDate
  readonly today?: HozoNativeControlDate
  readonly locale?: string
  readonly disabled: boolean
  readonly formattedValue: string
  readonly placeholder: string
  readonly accessibilityLabel?: string
  readonly dialogLabel: string
  /**
   * True when the caller passed a custom `renderDay` callback (distinct from
   * `@hozo/ui`'s default today-underline renderer). Native OS date pickers
   * cannot execute custom JS day cells, so adapters should return `null` here
   * to fall back cleanly to Hozo's calendar grid.
   */
  readonly hasCustomDayRenderer: boolean
  /**
   * Renders Hozo's styled, decision-005-verified trigger button (`accessibilityLabel`
   * + `accessibilityValue`) so modal OS pickers (e.g. Material 3 `DatePickerDialog`
   * or an iOS sheet hosting SwiftUI `DatePicker`) preserve form styling, `null`
   * placeholders, and screen-reader value announcements.
   */
  readonly renderTrigger: () => ReactNode
  readonly className?: string
  readonly style?: unknown
}

export interface HozoNativeBottomSheetProps {
  readonly open: boolean
  readonly onClose?: () => void
  readonly accessibilityLabel?: string
  readonly detents: readonly number[]
  readonly defaultDetent: number
  readonly dismissBelow?: number
  readonly handleAccessibilityLabel: string
  readonly testID?: string
  readonly children?: ReactNode
  readonly className?: string
  readonly sheetClassName?: string
  readonly style?: unknown
  readonly sheetStyle?: unknown
}

export interface HozoNativeMenuItem {
  readonly label: string
  readonly onSelect?: () => void
  readonly disabled?: boolean
}

export interface HozoNativeMenuProps {
  readonly trigger: ReactNode
  /** Set when `trigger` is a plain string; `undefined` for custom JSX triggers. */
  readonly triggerLabel?: string
  readonly items: readonly HozoNativeMenuItem[]
  readonly accessibilityLabel?: string
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  /** Renders Hozo's styled trigger button for native menus that wrap a custom anchor. */
  readonly renderTrigger: () => ReactNode
  readonly className?: string
  readonly style?: unknown
}

export interface HozoNativeSelectOption {
  readonly value: string
  readonly label: string
  readonly disabled?: boolean
}

export interface HozoNativeSelectProps {
  readonly options: readonly HozoNativeSelectOption[]
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly placeholder?: string
  readonly displayValue: string
  readonly accessibilityLabel?: string
  readonly cancelLabel: string
  readonly disabled: boolean
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  /** Renders Hozo's styled, decision-005-verified combobox trigger button. */
  readonly renderTrigger: () => ReactNode
  readonly className?: string
  readonly style?: unknown
  readonly testID?: string
}

/**
 * A selective native control renderer. Returning `null` or `undefined` declines
 * the render (for example when a prop has no faithful OS equivalent) so Hozo
 * falls back to its built-in accessible React Native implementation.
 */
export type HozoNativeControlRenderer<P> = (props: P) => ReactNode | null | undefined

export interface HozoNativeControls {
  readonly switch?: HozoNativeControlRenderer<HozoNativeSwitchProps> | null
  readonly slider?: HozoNativeControlRenderer<HozoNativeSliderProps> | null
  readonly datePicker?: HozoNativeControlRenderer<HozoNativeDatePickerProps> | null
  readonly bottomSheet?: HozoNativeControlRenderer<HozoNativeBottomSheetProps> | null
  readonly menu?: HozoNativeControlRenderer<HozoNativeMenuProps> | null
  readonly nativeSelect?: HozoNativeControlRenderer<HozoNativeSelectProps> | null
}

const CONTROL_KEYS = [
  'switch',
  'slider',
  'datePicker',
  'bottomSheet',
  'menu',
  'nativeSelect',
] as const

type ControlKey = (typeof CONTROL_KEYS)[number]

/**
 * Combines a parent control map with a subtree override.
 *
 * - An omitted or `undefined` key inherits from `base`.
 * - An explicit `null` key clears that slot for the subtree, opting back into
 *   Hozo's built-in React Native implementation for that control alone.
 */
export function mergeHozoNativeControls(
  base: HozoNativeControls | null | undefined,
  override: HozoNativeControls | null | undefined,
): HozoNativeControls | null {
  if (override === null) return null
  if (!override) return base ?? null
  if (!base) {
    const cleaned: Record<string, unknown> = {}
    let count = 0
    for (const key of CONTROL_KEYS) {
      const fn = override[key]
      if (fn) {
        cleaned[key] = fn
        count++
      }
    }
    return count > 0 ? (cleaned as HozoNativeControls) : null
  }
  const merged: Record<string, unknown> = {}
  let count = 0
  for (const key of CONTROL_KEYS) {
    const next = override[key]
    const resolved: HozoNativeControls[ControlKey] = next === undefined ? base[key] : next
    if (resolved) {
      merged[key] = resolved
      count++
    }
  }
  return count > 0 ? (merged as HozoNativeControls) : null
}

const NativeControlsContext = createContext<HozoNativeControls | null>(null)

export interface HozoNativeControlsProviderProps {
  /**
   * Native control renderers to register for this subtree, or `null` to disable
   * all inherited native controls below this boundary.
   */
  readonly controls: HozoNativeControls | null
  /**
   * Whether omitted slots inherit from an enclosing `HozoNativeControlsProvider`.
   * Defaults to `true`.
   */
  readonly inherit?: boolean
  readonly children?: ReactNode
}

/**
 * Registers selective platform-native control renderers (for example an
 * `@expo/ui` SwiftUI / Jetpack Compose adapter) for React Native subtrees.
 *
 * On Web this renders its children unchanged and controls keep emitting native
 * HTML/ARIA. On React Native, any unregistered slot or any renderer returning
 * `null` falls back to Hozo's built-in accessible React Native control.
 */
export function HozoNativeControlsProvider({
  controls,
  inherit = true,
  children,
}: HozoNativeControlsProviderProps) {
  const parent = useContext(NativeControlsContext)
  const value = useMemo(
    () =>
      inherit ? mergeHozoNativeControls(parent, controls) : mergeHozoNativeControls(null, controls),
    [parent, controls, inherit],
  )
  return createElement(NativeControlsContext.Provider, { value }, children)
}

/** Returns the active native control renderers for the current subtree, or `null`. */
export function useHozoNativeControls(): HozoNativeControls | null {
  return useContext(NativeControlsContext)
}
