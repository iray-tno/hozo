import type { AnalysisPlatform, prepareAnalysisStylex } from './analysis-stylex.ts'
import {
  ariaContextRoots,
  ariaImporterContext,
  type CompileDiagnostic,
  inspectStaticModuleImports,
} from './index.ts'

type Caller = { file: string; specifier: string }
type Snapshot = { file: string; source: string }
export type AriaContextAnalyzer = (
  file: string,
  source: string,
  input: string,
  platform: AnalysisPlatform,
  diagnostic: CompileDiagnostic,
) => boolean

// Lazily index only the selected snapshot, never files discovered on disk.
// A standalone compile cannot assume that an exported component has a parent.
export function createAriaContextAnalyzer(
  authored: readonly Snapshot[],
  sources: readonly string[],
  resolvers: ReturnType<typeof prepareAnalysisStylex>['resolvers'],
): AriaContextAnalyzer {
  const snapshots = new Map(authored.map(({ file, source }) => [file, source]))
  const requests = new Map<string, string[]>()
  const callers = new Map<AnalysisPlatform, Map<string, Caller[] | null>>()
  function index(platform: AnalysisPlatform) {
    const cached = callers.get(platform)
    if (cached) return cached
    const reverse = new Map<string, Caller[] | null>()
    for (const [file, source] of snapshots) {
      if (!requests.has(file)) {
        const result = inspectStaticModuleImports(source, file)
        if (result.diagnostics.length) return undefined
        requests.set(file, result.requests)
      }
      for (const specifier of requests.get(file)!) {
        const matches = resolvers[platform](specifier, file)
        // An explicit good import must not mask a second ambiguous one.
        if (matches.length !== 1) {
          for (const candidate of matches) reverse.set(candidate, null)
          continue
        }
        const target = matches[0]!
        if (reverse.get(target) === null) continue
        const edges = reverse.get(target) ?? []
        edges.push({ file, specifier })
        reverse.set(target, edges)
      }
    }
    callers.set(platform, reverse)
    return reverse
  }

  return (file, source, input, platform, diagnostic) => {
    if (snapshots.get(file) !== source) return false
    // Web may rewrite imports. Join on the actual stage's UTF-16 offset
    // and exact Rust-generated context diagnostic. The same code and span
    // can also report a missing property or a missing child.
    const root = ariaContextRoots(input, file, sources).find(
      (r) => r.spanStart === diagnostic.spanStart && r.message === diagnostic.message,
    )
    if (!root) return false
    let seen = false
    try {
      for (const edge of index(platform)?.get(file) ?? []) {
        const supplied = ariaImporterContext(
          snapshots.get(edge.file)!,
          edge.file,
          sources,
          edge.specifier,
          root.exported,
          root.role,
        )
        if (supplied === false) return false
        if (supplied) seen = true
      }
    } catch (error) {
      if (error instanceof Error && /MODULE_IMPORT_(SOURCE|REQUEST)_BUDGET/.test(error.message))
        return false
      throw error
    }
    return seen
  }
}
