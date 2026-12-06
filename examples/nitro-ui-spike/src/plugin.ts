// Minimal `nitro-ui-bundler@0.4.0` Rolldown plugin prototype (#2532).
//
// `packages/bundler/src/plugins.ts` in `margelo/nitro-ui@0.4.0` loads each
// plugin listed in `app.json` (`bundler.plugins`) as a default export with the
// signature `(context: { root, platform, mode }, options?) => RolldownPluginOption`.

import {
  type CompileDiagnostic,
  type CompiledNitroUiComponent,
  compileNitroUi,
} from '@hozo/compiler'

export interface NitroBundlerContext {
  root: string
  platform?: 'ios' | 'android' | string
  mode: 'development' | 'production' | string
}

export interface HozoNitroUiPluginOptions {
  /** Module specifier to import lowered NitroUI hosts from. Defaults to `'nitro-ui-renderer'`. */
  rendererModule?: string
  /** Whether to throw when error-severity diagnostics are emitted. Defaults to `false` in the spike. */
  failOnError?: boolean
}

export interface NitroTransformResult {
  code: string
  components: CompiledNitroUiComponent[]
  diagnostics: CompileDiagnostic[]
}

export interface RolldownLikePlugin {
  name: string
  transform(code: string, id: string): { code: string; map: null } | null
}

/**
 * Transforms a Hozo TSX source string into a `nitro-ui-renderer@0.4.0` TSX module.
 *
 * Splices compiled JSX spans and hook preludes in descending UTF-16 offset order,
 * strips `@hozo/core` value imports whose primitives were lowered, and prepends
 * deduplicated `nitro-ui-renderer` and `react` imports.
 */
export function transformForNitroUi(
  source: string,
  options: HozoNitroUiPluginOptions = {},
): NitroTransformResult {
  const rendererModule = options.rendererModule ?? 'nitro-ui-renderer'
  const components = compileNitroUi(source)
  const diagnostics = components.flatMap((c) => c.diagnostics)

  if (components.length === 0) {
    return { code: source, components, diagnostics }
  }

  if (options.failOnError) {
    const firstError = diagnostics.find((d) => d.severity === 'error')
    if (firstError) {
      throw new Error(`[hozo-nitro-ui] ${firstError.code}: ${firstError.message}`)
    }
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

  // Apply edits back-to-front so earlier UTF-16 offsets stay valid.
  edits.sort((a, b) => b.start - a.start || b.end - a.end)
  let code = source
  for (const edit of edits) {
    code = `${code.slice(0, edit.start)}${edit.replacement}${code.slice(edit.end)}`
  }

  // Strip `@hozo/core` primitive import statements replaced by NitroUI hosts.
  code = code.replace(/^\s*import\s+\{[^}]*\}\s+from\s+['"]@hozo\/core['"];?\r?\n?/gm, '')

  const nitroImports = [...new Set(components.flatMap((c) => c.nitroImports))].sort()
  const reactImports = [...new Set(components.flatMap((c) => c.reactImports))].sort()

  const header: string[] = []
  if (reactImports.length > 0) {
    header.push(`import { ${reactImports.join(', ')} } from 'react'`)
  }
  if (nitroImports.length > 0) {
    header.push(`import { ${nitroImports.join(', ')} } from '${rendererModule}'`)
  }

  if (header.length > 0) {
    code = `${header.join('\n')}\n${code}`
  }

  return { code, components, diagnostics }
}

/**
 * `nitro-ui-bundler@0.4.0`-compatible Rolldown plugin factory (`app.json` -> `bundler.plugins`).
 */
export default function hozoNitroUiPlugin(
  _context: NitroBundlerContext,
  options: HozoNitroUiPluginOptions = {},
): RolldownLikePlugin {
  return {
    name: 'hozo-nitro-ui',
    transform(code: string, id: string) {
      if (!/\.(tsx|jsx)$/.test(id) || !code.includes('@hozo/core')) {
        return null
      }
      const result = transformForNitroUi(code, options)
      if (result.components.length === 0) {
        return null
      }
      return { code: result.code, map: null }
    },
  }
}
