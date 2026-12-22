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
import {
  type NamedControl,
  summarizeControlNames,
  summarizeModuleExports,
  summarizeTextForwarding,
} from './index.ts'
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

type Read = (file: string) => string | undefined

/** A relative import's file, as the platform's bundler resolves it. */
function resolver(read: Read, native: boolean) {
  return (from: string, specifier: string) => {
    const base = path.resolve(path.dirname(from), specifier)
    return [
      base,
      // As Metro resolves it: the platform's half of a split component wins.
      ...(native ? EXTENSIONS.map((extension) => `${base}.native${extension}`) : []),
      ...EXTENSIONS.map((extension) => base + extension),
      ...EXTENSIONS.map((extension) => path.join(base, `index${extension}`)),
    ].find((file) => read(file) !== undefined)
  }
}

/**
 * Every value name `entry` exports, following `export * from` into the
 * package's own files. Undefined when that cannot be known: a file that
 * does not parse, or a star from another package, which could export
 * anything.
 */
export function exportedNames(
  entry: string,
  native: boolean,
  read: Read = readFromDisk,
): Set<string> | undefined {
  const resolve = resolver(read, native)
  const names = new Set<string>()
  const seen = new Set<string>()
  const visit = (file: string, star: boolean): boolean => {
    if (seen.has(file)) return true
    seen.add(file)
    const source = read(file)
    if (source === undefined) return false
    const exports = summarizeModuleExports(source)
    if (!exports.parsed) return false
    // `export *` passes on everything but the default.
    for (const name of exports.names) if (!star || name !== 'default') names.add(name)
    return exports.stars.every((specifier) => {
      if (!specifier.startsWith('.')) return false
      const target = resolve(file, specifier)
      return target !== undefined && visit(target, true)
    })
  }
  return visit(entry, false) ? names : undefined
}

interface FoundControl {
  control: NamedControl
  /** The file that says it, which its relative `forwards` starts from. */
  file: string
}

/** Each exported name to what its file says, following relative re-exports. */
function walk(entry: string, read: Read, native: boolean) {
  const found = new Map<string, FoundControl>()
  const seen = new Set<string>()
  const resolve = resolver(read, native)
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
      // `Form.Field` goes wherever its export `Form` does.
      const [owner, ...members] = control.name.split('.')
      for (const as of publishedAs(owner!)) found.set([as, ...members].join('.'), { control, file })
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

/**
 * The props that name the control, following a component handed on to
 * another: to a file of this package by reading it, to a dependency by
 * its manifest.
 */
function namingProps(
  start: FoundControl,
  platform: 'web' | 'native',
  options: ControlNamesOptions,
  read: Read,
): string[] | undefined {
  const native = platform === 'native'
  const resolve = resolver(read, native)
  const seen = new Set<string>()
  let { control, file } = start
  while (control.forwards) {
    const { module, name } = control.forwards
    if (!module.startsWith('.')) return options.dependency(module)?.[name]?.[platform]
    const target = resolve(file, module)
    const key = `${target}\u0000${name}`
    // Two files that hand on to each other name nothing.
    if (!target || seen.has(key)) return undefined
    seen.add(key)
    const next = walk(target, read, native).get(name)
    if (!next) return undefined
    ;({ control, file } = next)
  }
  return control.keys.filter((key) => !native || NATIVE_NAMING.has(key))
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
    for (const [name, found] of platforms[platform]) {
      const keys = namingProps(found, platform, options, read)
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
