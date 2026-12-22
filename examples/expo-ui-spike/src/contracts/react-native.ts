// Minimal React Native surface referenced by `@expo/ui@58.2.0` contracts
// (`useColorScheme`, `ColorValue`, `StyleProp`, `ViewStyle`) plus a mock host
// controller for deterministic Node runtime tests.

export type ColorValue = string
export type ColorSchemeName = 'light' | 'dark' | null | undefined

export interface ViewStyle {
  flex?: number
  width?: number | `${number}%`
  height?: number | `${number}%`
  backgroundColor?: ColorValue
  padding?: number
}

export type StyleProp<T> = T | readonly (T | null | undefined | false)[] | null | undefined

export interface LayoutChangeEvent {
  nativeEvent: {
    layout: { x: number; y: number; width: number; height: number }
  }
}

let mockColorScheme: 'light' | 'dark' = 'light'

export function __setMockColorScheme(scheme: 'light' | 'dark'): void {
  mockColorScheme = scheme
}

export function __resetMockColorScheme(): void {
  mockColorScheme = 'light'
}

export function useColorScheme(): ColorSchemeName {
  return mockColorScheme
}
