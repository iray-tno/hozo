// The manifest's `controlNames` channel (#2852): which props of a render
// prop's argument name the control it draws, per export and platform.
//
// Each file says what it shows (`summarizeControlNames`). A component that
// renders the label itself lists the props; one that hands its children on
// to an imported component (`@hozo/ui`'s `Field` to `@hozo/form`'s) names
// that component, and its package's manifest says the rest. The Web and
// Native entries are walked separately, because the props differ: `id` for a
// `<label for>`, `accessibilityLabelledBy` for a label's `nativeID`.

import {
  type NamedControl,
  summarizeControlNames,
  summarizeModuleExports,
  summarizeTextForwarding,
} from './index.ts'
import type { ControlNames } from './owner-package.ts'
import { definitions, MAX_KEY_SEGMENTS, readFromDisk, relativeResolver } from './package-exports.ts'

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

type Read = (file: string) => string | undefined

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
  const resolve = relativeResolver(read, native)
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

/** Each exported name to what its file says, through the package's own re-exports. */
function walk(entry: string, read: Read, native: boolean): Map<string, FoundControl> {
  const surface = (file: string) => {
    const source = read(file)
    return source === undefined ? undefined : summarizeTextForwarding(source)
  }
  const found = new Map<string, FoundControl>()
  for (const [as, { file, name }] of definitions(entry, surface, relativeResolver(read, native))) {
    for (const control of summarizeControlNames(read(file)!)) {
      // `Form.Field` goes wherever its export `Form` does.
      const [owner, ...members] = control.name.split('.')
      const key = [as, ...members].join('.')
      if (owner === name && key.split('.').length <= MAX_KEY_SEGMENTS)
        found.set(key, { control, file })
    }
  }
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
  const resolve = relativeResolver(read, native)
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
