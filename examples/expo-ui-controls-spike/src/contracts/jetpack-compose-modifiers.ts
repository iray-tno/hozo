// Verbatim TypeScript modifier contracts extracted from `@expo/ui@58.2.1`
// (`build/jetpack-compose/modifiers/index.d.ts`) paired with deterministic
// `ModifierConfig` factories for Node tests.

export interface ModifierConfig {
  $type: string
  [key: string]: unknown
}

export type ExpoModifier = ModifierConfig

export interface SemanticsConfig {
  contentType?: string
  contentDescription?: string
}

export const semantics = (params: SemanticsConfig): ModifierConfig => ({
  $type: 'semantics',
  ...params,
})

export const toggleable = (
  value: boolean,
  handler: () => void,
  options?: {
    role?: 'checkbox' | 'radioButton' | 'switch' | 'tab'
    enabled?: boolean
  },
): ModifierConfig => ({
  $type: 'toggleable',
  value,
  handler,
  ...options,
})

export const fillMaxWidth = (fraction?: number): ModifierConfig => ({
  $type: 'fillMaxWidth',
  fraction: fraction ?? 1,
})

export const fillMaxHeight = (fraction?: number): ModifierConfig => ({
  $type: 'fillMaxHeight',
  fraction: fraction ?? 1,
})

export const menuAnchor = (
  type: 'primaryNotEditable' | 'primaryEditable' | 'secondaryEditable' = 'primaryNotEditable',
  enabled = true,
): ModifierConfig => ({
  $type: 'menuAnchor',
  type,
  enabled,
})

export const testID = (tag: string): ModifierConfig => ({
  $type: 'testID',
  tag,
})
