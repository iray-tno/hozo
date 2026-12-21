// The manifest's `controlNames` channel (#2852): which props of a render
// prop's argument name the control it draws, per export and platform.
//
// Each file says what it shows (`summarizeControlNames`). A component that
// renders the label itself lists the props; one that hands its children on
// to an imported component (`@hozo/ui`'s `Field` to `@hozo/form`'s) names
// that component, and its package's manifest says the rest. The Web and
// Native entries are walked separately, because the props differ: `id` for a
// `<label for>`, `accessibilityLabelledBy` for a label's `nativeID`.

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { type NamedControl, summarizeControlNames, summarizeTextForwarding } from './index.ts'
import type { ControlNames } from './owner-package.ts'

export type { ControlNames }

export interface ControlNamesOptions {
  /** The package's Web entry, absolute. */
  entry: string
  /** Its Native entry, absolute. The Web entry when the package has one. */
  nativeEntry?: string
  /**
   * The `controlNames` of a package this one imports from, by specifier.
   * Undefined for a package with no manifest or none in it.
   */
  dependency: (specifier: string) => ControlNames | undefined
  readSource?: (file: string) => string | undefined
}

const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js']

/**
 * The props that can name a control on Native. React Native has no `for`,
 * so a key a file links to a `<label htmlFor>` (`id`) names nothing there,
 * whichever entry the file was reached from.
 */
const NATIVE_NAMING = new Set([
  'accessibilityLabel',
  'aria-label',
  'accessibilityLabelledBy',
  'aria-labelledby',
])

function readFromDisk(file: string): string | undefined {
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

/** Each exported name to what its file says, following relative re-exports. */
function walk(entry: string, read: (file: string) => string | undefined, native: boolean) {
  const found = new Map<string, NamedControl>()
  const seen = new Set<string>()
  const resolve = (from: string, specifier: string) => {
    const base = path.resolve(path.dirname(from), specifier)
    return [
      base,
      // As Metro resolves it: the platform's half of a split component wins.
      ...(native ? EXTENSIONS.map((extension) => `${base}.native${extension}`) : []),
      ...EXTENSIONS.map((extension) => base + extension),
      ...EXTENSIONS.map((extension) => path.join(base, `index${extension}`)),
    ].find((file) => read(file) !== undefined)
  }
  // `wanted` maps a name the file exports to the names the entry publishes
  // it under; undefined is the entry itself, every name as itself.
  const visit = (file: string, wanted: Map<string, string[]> | undefined) => {
    const key = `${file}\u0000${wanted ? JSON.stringify([...wanted]) : '*'}`
    if (seen.has(key)) return
    seen.add(key)
    const source = read(file)
    if (source === undefined) return
    const publishedAs = (name: string) => (wanted ? (wanted.get(name) ?? []) : [name])
    for (const control of summarizeControlNames(source)) {
      for (const as of publishedAs(control.name)) found.set(as, control)
    }
    const next = new Map<string, Map<string, string[]>>()
    for (const reexport of summarizeTextForwarding(source).reexports) {
      if (!reexport.specifier.startsWith('.')) continue
      const names = next.get(reexport.specifier) ?? new Map<string, string[]>()
      for (const as of publishedAs(reexport.exported)) {
        names.set(reexport.imported, [...(names.get(reexport.imported) ?? []), as])
      }
      if (names.size > 0) next.set(reexport.specifier, names)
    }
    for (const [specifier, names] of next) {
      const target = resolve(file, specifier)
      if (target) visit(target, names)
    }
  }
  visit(entry, undefined)
  return found
}

/** The `controlNames` channel for a package, sorted by export. */
export function buildControlNames(options: ControlNamesOptions): ControlNames {
  const read = options.readSource ?? readFromDisk
  const platforms = {
    web: walk(options.entry, read, false),
    native: walk(options.nativeEntry ?? options.entry, read, true),
  }
  const out: ControlNames = {}
  for (const platform of ['web', 'native'] as const) {
    for (const [name, control] of platforms[platform]) {
      const keys = control.forwards
        ? options.dependency(control.forwards.module)?.[control.forwards.name]?.[platform]
        : control.keys.filter((key) => platform === 'web' || NATIVE_NAMING.has(key))
      if (!keys || keys.length === 0) continue
      out[name] = { ...out[name], [platform]: [...keys] }
    }
  }
  return Object.fromEntries(
    Object.keys(out)
      .sort()
      .map((name) => {
        const row = out[name]!
        return [
          name,
          {
            ...(row.native ? { native: row.native } : {}),
            ...(row.web ? { web: row.web } : {}),
          },
        ]
      }),
  )
}
