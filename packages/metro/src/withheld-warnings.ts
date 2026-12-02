// How many installed-package warnings a Metro bundle left out (#2508).
//
// Vite counts them in `buildEnd`, in the process that compiled them. Metro
// has nowhere like that: each file is compiled in a worker process, and on
// a warm cache it is not compiled at all -- its output comes from Metro's
// cache and the Hozo transform never runs. A count kept during the run
// would read 0 on the second build of an unchanged project.
//
// So the count is kept beside the cache instead. A worker that compiles an
// installed file appends one line per diagnostic site: the file, its size
// and mtime, and how many warnings it left out there. At the end of each
// bundle, Metro's serializer hook -- which every bundle passes, Expo's
// included, because `IncrementalBundler` calls it rather than the
// serializer -- sums those lines over the modules the bundle actually
// contains. A line whose file has since changed size or mtime is ignored:
// the file was reinstalled or patched, so Metro compiles it again and the
// worker writes a new line.
//
// Lines are kept per site, latest wins, so a transform Metro retries or
// repeats for another platform replaces its own count rather than adding to
// it. Every installed file a site sees is recorded, 0 included, so a count
// that has gone down is replaced too.

import {
  appendFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { threadId } from 'node:worker_threads'

import { hiddenWarningsSummary, isInstalledPackage } from '@hozo/compiler/diagnostics'
import { CACHE_DIR } from '@hozo/compiler/project'

/** Where in the transform a count came from; one line per file per site. */
export type WithheldSite = 'canvas' | 'classes' | 'components'

interface WithheldRecord {
  file: string
  site: WithheldSite
  size: number
  mtimeMs: number
  count: number
  at: number
}

const RECORDS = 'records.json'

export function withheldDirectory(projectRoot: string): string {
  return path.join(projectRoot, CACHE_DIR, 'withheld-warnings')
}

const madeDirectories = new Set<string>()

/**
 * Notes how many warnings one site of one installed file left out. Called
 * in the worker, for every installed file the site reports on. Never
 * fails the transform: a count is not worth a build.
 */
export function recordWithheld(
  projectRoot: string | undefined,
  filename: string,
  site: WithheldSite,
  count: number,
): void {
  if (!projectRoot || !isInstalledPackage(filename)) return
  try {
    const file = path.resolve(projectRoot, filename)
    const { size, mtimeMs } = statSync(file)
    const directory = withheldDirectory(projectRoot)
    if (!madeDirectories.has(directory)) {
      mkdirSync(directory, { recursive: true })
      madeDirectories.add(directory)
    }
    const record: WithheldRecord = { file, site, size, mtimeMs, count, at: Date.now() }
    // One file per worker, so no two writers share a file.
    appendFileSync(
      path.join(directory, `${process.pid}-${threadId}.jsonl`),
      `${JSON.stringify(record)}\n`,
    )
  } catch {}
}

/**
 * The main process's view of the records: merged from the workers' files
 * into one, so the directory does not grow with every cold build.
 */
export class WithheldWarnings {
  private readonly directory: string
  private byFile: Map<string, Map<WithheldSite, WithheldRecord>> | undefined

  constructor(projectRoot: string) {
    this.directory = withheldDirectory(projectRoot)
  }

  /** Takes in whatever the workers have written since; true if anything. */
  private consume(): boolean {
    if (!this.byFile) {
      this.byFile = new Map()
      try {
        const saved = JSON.parse(readFileSync(path.join(this.directory, RECORDS), 'utf8'))
        for (const record of saved as WithheldRecord[]) this.merge(record)
      } catch {}
    }
    let names: string[]
    try {
      names = readdirSync(this.directory).filter((name) => name.endsWith('.jsonl'))
    } catch {
      return false
    }
    let changed = false
    for (const name of names) {
      // Renamed before reading, so a line a worker appends meanwhile goes
      // to a new file under the old name rather than being deleted unread.
      const taken = path.join(this.directory, `${name}.${process.pid}.taken`)
      try {
        renameSync(path.join(this.directory, name), taken)
      } catch {
        continue
      }
      try {
        for (const line of readFileSync(taken, 'utf8').split('\n')) {
          if (!line) continue
          try {
            this.merge(JSON.parse(line) as WithheldRecord)
            changed = true
          } catch {}
        }
      } finally {
        rmSync(taken, { force: true })
      }
    }
    if (changed) {
      const all = [...this.byFile.values()].flatMap((sites) => [...sites.values()])
      const temporary = path.join(this.directory, `${RECORDS}.${process.pid}`)
      try {
        writeFileSync(temporary, JSON.stringify(all))
        renameSync(temporary, path.join(this.directory, RECORDS))
      } catch {}
    }
    return changed
  }

  private merge(record: WithheldRecord): void {
    let sites = this.byFile!.get(record.file)
    if (!sites) this.byFile!.set(record.file, (sites = new Map()))
    const previous = sites.get(record.site)
    if (!previous || previous.at <= record.at) sites.set(record.site, record)
  }

  /** How many warnings were left out of the modules at these paths. */
  total(modules: Iterable<string>): number {
    this.consume()
    let total = 0
    for (const module of modules) {
      const sites = this.byFile!.get(module)
      if (!sites) continue
      let stat: { size: number; mtimeMs: number }
      try {
        stat = statSync(module)
      } catch {
        continue
      }
      for (const record of sites.values()) {
        if (record.size === stat.size && record.mtimeMs === stat.mtimeMs) total += record.count
      }
    }
    return total
  }
}

interface SerializerGraph {
  dependencies: Map<string, unknown>
  entryPoints?: Iterable<string>
  transformOptions?: { platform?: string | null }
}

type SerializerHook = (graph: SerializerGraph, delta: unknown) => unknown

/**
 * Metro's `serializer.experimentalSerializerHook`, wrapping any the config
 * already had. Prints the summary when a bundle's count changes, so the dev
 * server says it once rather than on every reload.
 */
export function withheldWarningsHook(
  projectRoot: string,
  previous: SerializerHook | undefined,
  print: (message: string) => void = (message) => console.info(message),
): SerializerHook {
  const tally = new WithheldWarnings(projectRoot)
  const printed = new Map<string, number>()
  return (graph, delta) => {
    const result = previous?.(graph, delta)
    try {
      const count = tally.total(graph.dependencies.keys())
      const bundle = `${graph.transformOptions?.platform ?? ''}\u0000${[...(graph.entryPoints ?? [])].join('\u0000')}`
      if (printed.get(bundle) !== count) {
        printed.set(bundle, count)
        const summary = hiddenWarningsSummary(count)
        if (summary) print(summary)
      }
    } catch {}
    return result
  }
}
