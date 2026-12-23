// Persistent project index for cross-file StyleX analysis.
//
// Candidate classes and module exports have the same owner -- the bundler's
// one complete project walk -- but not the same invalidation semantics. A
// candidate cache cares about the union of class names; an imported sheet
// cares that its defining source changed even when its exported member names
// did not. Keeping this beside rather than inside the Rust candidate snapshot
// avoids making either cache answer the other's question.

import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import {
  type StylexExternalBinding,
  type StylexModuleSource,
  type StylexModuleSummary,
  summarizeStylexModule,
} from './index.ts'

// Import-reference evidence changes the meaning of a summary even when its
// export facts and defining bytes are identical. Old caches must be rescanned.
const SNAPSHOT_VERSION = 5

interface FileEntry {
  modifiedMs: number
  contentHash: string
  summary: StylexModuleSummary
}

interface Snapshot {
  version: number
  files: Record<string, FileEntry>
}

export interface CachedStylexModule {
  path: string
  /** SHA-256 of the defining source, used as the Rust lowering cache key. */
  contentHash: string
  summary: StylexModuleSummary
}

export interface StylexResolutionRequest {
  importer: string
  specifier: string
}

export interface StylexResolvedBindings {
  importer: string
  bindings: StylexExternalBinding[]
}

function emptySnapshot(): Snapshot {
  return { version: SNAPSHOT_VERSION, files: {} }
}

function loadSnapshot(file: string): Snapshot {
  try {
    const value = JSON.parse(readFileSync(file, 'utf8')) as Partial<Snapshot>
    if (value.version !== SNAPSHOT_VERSION || !value.files || typeof value.files !== 'object') {
      return emptySnapshot()
    }
    return value as Snapshot
  } catch {
    // Missing, old, or interrupted cache output costs one rescan. It must
    // never cost the build: all of this is derived from authored source.
    return emptySnapshot()
  }
}

function sourceHash(source: string): string {
  return createHash('sha256').update(source).digest('hex')
}

function hasGraphFacts(summary: StylexModuleSummary): boolean {
  return summary.exports.length > 0 || summary.reexports.length > 0
}

function moduleSpellings(importer: string, target: string): Set<string> {
  let relative = path.relative(path.dirname(importer), target).replaceAll('\\', '/')
  if (!relative.startsWith('.')) relative = `./${relative}`
  const extension = path.posix.extname(relative)
  const withoutExtension = extension ? relative.slice(0, -extension.length) : relative
  const spellings = new Set([relative, withoutExtension])
  if (/\/index$/.test(withoutExtension)) {
    spellings.add(withoutExtension.slice(0, -'/index'.length) || '.')
  }
  if (['.ts', '.tsx', '.mts'].includes(extension)) {
    spellings.add(`${withoutExtension}.js`)
  }
  return spellings
}

/** Export summaries keyed by the absolute path the project walk discovered. */
export class StylexModuleCache {
  readonly #file: string | undefined
  readonly #resolverOnly: boolean
  #snapshot: Snapshot
  #dirty = false
  #sources = new Map<string, string>()
  #resolved = new Map<string, Map<string, string>>()

  constructor(file?: string, options: { resolverOnly?: boolean } = {}) {
    this.#file = file
    this.#resolverOnly = options.resolverOnly ?? false
    this.#snapshot = file ? loadSnapshot(file) : emptySnapshot()
  }

  isCurrent(file: string, modifiedMs: number): boolean {
    return this.#snapshot.files[file]?.modifiedMs === modifiedMs
  }

  /**
   * Analyze one source and replace its entry.
   *
   * Returns whether a consumer's answer may have changed. A touch with the
   * same bytes is not a graph change; changing an exported sheet's values is,
   * even when its public names and statuses stay identical.
   */
  scanFile(file: string, source: string, modifiedMs: number): boolean {
    const next: FileEntry = {
      modifiedMs,
      contentHash: sourceHash(source),
      // Almost every project file is not StyleX. Avoid paying for a second
      // full TS parse beside the candidate byte scan when the package name
      // is not present at all; false positives merely take the safe path.
      summary:
        source.includes('@stylexjs/stylex') ||
        /\bexport\s*(?:\*|\{)[\s\S]*?\bfrom\s*['"]/.test(source)
          ? summarizeStylexModule(source, file)
          : { exports: [], reexports: [], imports: [] },
    }
    const previous = this.#snapshot.files[file]
    if (previous?.modifiedMs === next.modifiedMs && previous.contentHash === next.contentHash) {
      return false
    }
    this.#snapshot.files[file] = next
    if (previous?.contentHash !== next.contentHash) this.#resolved.delete(file)
    if (hasGraphFacts(next.summary)) this.#sources.set(file, source)
    else this.#sources.delete(file)
    this.#dirty = true
    const hadFacts = previous ? hasGraphFacts(previous.summary) : false
    const hasFacts = hasGraphFacts(next.summary)
    return (hadFacts || hasFacts) && previous?.contentHash !== next.contentHash
  }

  forget(file: string): boolean {
    if (!(file in this.#snapshot.files)) return false
    const changed = hasGraphFacts(this.#snapshot.files[file]!.summary)
    delete this.#snapshot.files[file]
    this.#sources.delete(file)
    this.#resolved.delete(file)
    this.#dirty = true
    return changed
  }

  retainFiles(files: readonly string[]): number {
    const present = new Set(files)
    const missing = Object.keys(this.#snapshot.files).filter((file) => !present.has(file))
    for (const file of missing) this.forget(file)
    return missing.length
  }

  get(file: string): CachedStylexModule | undefined {
    const entry = this.#snapshot.files[file]
    return entry
      ? { path: file, contentHash: entry.contentHash, summary: entry.summary }
      : undefined
  }

  /** Re-export edges that need the active bundler's alias/package resolver. */
  resolutionRequests(): StylexResolutionRequest[] {
    return this.#candidates().flatMap((module) =>
      module.summary.reexports.map((reexport) => ({
        importer: module.path,
        specifier: reexport.specifier,
      })),
    )
  }

  /** Imports in StyleX-using sources that may name a registered sheet. */
  importResolutionRequests(): StylexResolutionRequest[] {
    return Object.keys(this.#snapshot.files)
      .sort()
      .flatMap((importer) =>
        this.#snapshot.files[importer]!.summary.imports.map((specifier) => ({
          importer,
          specifier,
        })),
      )
  }

  reexportSpecifiers(file: string): string[] {
    return this.get(file)?.summary.reexports.map((reexport) => reexport.specifier) ?? []
  }

  importSpecifiers(file: string): string[] {
    return this.get(file)?.summary.imports ?? []
  }

  /** Replace the resolver-owned links for one importer. */
  setResolvedBindings(importer: string, bindings: readonly StylexExternalBinding[]): boolean {
    const absoluteImporter = path.resolve(importer)
    const normalized = new Map(
      bindings
        .map((binding) => [binding.specifier, path.resolve(binding.moduleId)] as const)
        .sort(([left], [right]) => left.localeCompare(right)),
    )
    const previous = this.#resolved.get(absoluteImporter) ?? new Map<string, string>()
    const changed =
      previous.size !== normalized.size ||
      [...normalized].some(([specifier, moduleId]) => previous.get(specifier) !== moduleId)
    if (normalized.size > 0) this.#resolved.set(absoluteImporter, normalized)
    else this.#resolved.delete(absoluteImporter)
    return changed
  }

  /** Atomically replace resolver-owned edges, for platform-scoped workers. */
  replaceResolvedBindings(entries: readonly StylexResolvedBindings[]): boolean {
    const next = new Map<string, Map<string, string>>()
    for (const { importer, bindings } of entries) {
      const normalized = new Map(
        bindings
          .map((binding) => [binding.specifier, path.resolve(binding.moduleId)] as const)
          .sort(([left], [right]) => left.localeCompare(right)),
      )
      if (normalized.size > 0) next.set(path.resolve(importer), normalized)
    }
    const changed =
      this.#resolved.size !== next.size ||
      [...next].some(([importer, bindings]) => {
        const previous = this.#resolved.get(importer)
        return (
          previous?.size !== bindings.size ||
          [...bindings].some(([specifier, moduleId]) => previous?.get(specifier) !== moduleId)
        )
      })
    this.#resolved = next
    return changed
  }

  #candidates(): CachedStylexModule[] {
    return Object.keys(this.#snapshot.files)
      .sort()
      .flatMap((file) => {
        const entry = this.#snapshot.files[file]!
        return hasGraphFacts(entry.summary)
          ? [{ path: file, contentHash: entry.contentHash, summary: entry.summary }]
          : []
      })
  }

  modules(): CachedStylexModule[] {
    const candidates = this.#candidates()
    const byPath = new Map(candidates.map((module) => [module.path, module]))
    const included = new Set(
      candidates.filter((module) => module.summary.exports.length > 0).map((module) => module.path),
    )
    const edges = new Map<string, string[]>()
    for (const module of candidates) {
      const targets = module.summary.reexports.flatMap((reexport) => {
        const resolved = this.#resolved.get(module.path)?.get(reexport.specifier)
        const target = resolved
          ? byPath.get(resolved)
          : this.#resolverOnly
            ? undefined
            : candidates.find((candidate) =>
                moduleSpellings(module.path, candidate.path).has(reexport.specifier),
              )
        return target ? [target.path] : []
      })
      edges.set(module.path, targets)
    }
    // Grow backwards from real StyleX definitions. Unrelated application
    // barrels may also contain `export ... from`; they stay out of the
    // parsed registry unless their chain actually reaches one.
    for (let pass = 0; pass < candidates.length; pass++) {
      for (const module of candidates) {
        if (included.has(module.path)) continue
        const reachesStylex = edges.get(module.path)?.some((target) => included.has(target))
        if (reachesStylex) included.add(module.path)
      }
    }
    return candidates.filter((module) => included.has(module.path))
  }

  get size(): number {
    return this.modules().length
  }

  /** Sources registered once in Rust, where their typed rules are cached. */
  moduleSources(): StylexModuleSource[] {
    const modules = this.modules()
    return modules.map((module) => ({
      id: module.path,
      contentHash: module.contentHash,
      source: this.#sources.get(module.path) ?? readFileSync(module.path, 'utf8'),
      sourceFile: module.path,
      links: this.#bindingsFor(module.path, modules),
    }))
  }

  /**
   * ESM spellings that can name each indexed StyleX module.
   *
   * The Rust parser matches these against real import entries, so emitting
   * an unused spelling is harmless. Relative spellings are derived here;
   * aliases are accepted only after the active bundler resolves them.
   */
  bindingsFor(importer: string): StylexExternalBinding[] {
    return this.#bindingsFor(importer, this.modules())
  }

  /** Exact resolver-owned link; unlike bindingsFor, this does not infer registry membership. */
  resolvedBindingFor(importer: string, specifier: string): string | undefined {
    return this.#resolved.get(path.resolve(importer))?.get(specifier)
  }

  #bindingsFor(importer: string, modules: readonly CachedStylexModule[]): StylexExternalBinding[] {
    const bindings = new Map<string, string>()
    const included = new Set(modules.map((module) => module.path))
    for (const module of this.#resolverOnly ? [] : modules) {
      if (module.path === importer) continue
      for (const specifier of moduleSpellings(importer, module.path)) {
        bindings.set(specifier, module.path)
      }
    }
    for (const [specifier, moduleId] of this.#resolved.get(importer) ?? []) {
      if (included.has(moduleId)) bindings.set(specifier, moduleId)
    }
    return [...bindings].map(([specifier, moduleId]) => ({ specifier, moduleId }))
  }

  persist(): void {
    if (!this.#dirty || !this.#file) return
    mkdirSync(path.dirname(this.#file), { recursive: true })
    // Turbopack runs the loader in several processes over one cache. With one
    // temporary name between them, the first rename took the file away and the
    // second failed the build.
    const temporary = `${this.#file}.${randomUUID()}.tmp`
    try {
      writeFileSync(temporary, `${JSON.stringify(this.#snapshot, null, 2)}\n`)
      renameSync(temporary, this.#file)
    } catch (error) {
      rmSync(temporary, { force: true })
      // Windows refuses to replace a file another process is replacing or
      // reading. That process's snapshot stands, and what this one would have
      // added costs a rescan, not the build.
      const { code } = error as NodeJS.ErrnoException
      if (process.platform === 'win32' && (code === 'EPERM' || code === 'EACCES')) return
      throw error
    }
    this.#dirty = false
  }
}
