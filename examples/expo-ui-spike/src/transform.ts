import {
  type CompileDiagnostic,
  type CompiledExpoUiComponent,
  compileExpoUi,
  type ExpoUiCompileOptions,
} from '@hozo/compiler'

export interface ExpoUiTransformResult {
  code: string
  components: CompiledExpoUiComponent[]
  diagnostics: CompileDiagnostic[]
  hostCount: number
  rnHostViewCount: number
}

/**
 * Splices compiled `@expo/ui@58.2.0` JSX spans and hook preludes back-to-front
 * by UTF-16 offset, strips `@hozo/core` primitive imports, and prepends
 * deduplicated `@expo/ui/{swift-ui,jetpack-compose}` and `react-native` imports.
 */
export function transformForExpoUi(
  source: string,
  options: ExpoUiCompileOptions = {},
): ExpoUiTransformResult {
  const target = options.target ?? 'swift-ui'
  const components = compileExpoUi(source, {
    target,
    wrapHost: options.wrapHost ?? true,
  })
  const diagnostics = components.flatMap((c) => c.diagnostics)
  const hostCount = components.reduce((sum, c) => sum + c.hostCount, 0)
  const rnHostViewCount = components.reduce((sum, c) => sum + c.rnHostViewCount, 0)

  if (components.length === 0) {
    return { code: source, components, diagnostics, hostCount, rnHostViewCount }
  }

  const edits: { start: number; end: number; replacement: string }[] = []
  const preludesBySlot = new Map<number, string[]>()

  for (const component of components) {
    edits.push({
      start: component.spanStart,
      end: component.spanEnd,
      replacement: component.jsx,
    })
    if (component.prelude.length > 0 && typeof component.hookSlot === 'number') {
      const existing = preludesBySlot.get(component.hookSlot) ?? []
      for (const stmt of component.prelude) {
        if (!existing.includes(stmt)) {
          existing.push(stmt)
        }
      }
      preludesBySlot.set(component.hookSlot, existing)
    }
  }

  for (const [slot, statements] of preludesBySlot) {
    edits.push({
      start: slot,
      end: slot,
      replacement: `\n  ${statements.join('\n  ')}\n`,
    })
  }

  edits.sort((a, b) => b.start - a.start || b.end - a.end)
  let code = source
  for (const edit of edits) {
    code = `${code.slice(0, edit.start)}${edit.replacement}${code.slice(edit.end)}`
  }

  // Remove `@hozo/core` value imports replaced by `@expo/ui` host primitives.
  code = code.replace(/^\s*import\s+\{[^}]*\}\s+from\s+['"]@hozo\/core['"];?\r?\n?/gm, '')

  const uiModule = target === 'swift-ui' ? '@expo/ui/swift-ui' : '@expo/ui/jetpack-compose'
  const modModule = `${uiModule}/modifiers`
  const uiImports = [...new Set(components.flatMap((c) => c.uiImports))].sort()
  const modifierImports = [...new Set(components.flatMap((c) => c.modifierImports))].sort()
  const rnImports = [...new Set(components.flatMap((c) => c.reactNativeImports))].sort()
  const reactImports = [...new Set(components.flatMap((c) => c.reactImports))].sort()

  const header: string[] = []
  if (reactImports.length > 0) {
    header.push(`import { ${reactImports.join(', ')} } from 'react'`)
  }
  if (rnImports.length > 0) {
    header.push(`import { ${rnImports.join(', ')} } from 'react-native'`)
  }
  if (uiImports.length > 0) {
    header.push(`import { ${uiImports.join(', ')} } from '${uiModule}'`)
  }
  if (modifierImports.length > 0) {
    header.push(`import { ${modifierImports.join(', ')} } from '${modModule}'`)
  }

  if (header.length > 0) {
    code = `${header.join('\n')}\n${code}`
  }

  return { code, components, diagnostics, hostCount, rnHostViewCount }
}
