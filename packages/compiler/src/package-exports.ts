// Which file defines each name a module exports, following the re-exports
// inside one package or project. Shared by the manifest's channels, so
// `textForwarding` and `controlNames` agree on what an entry publishes.

import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js']

/** Undefined for a directory too: `./parts` is tried before its index. */
export function readFromDisk(file: string): string | undefined {
  return statSync(file, { throwIfNoEntry: false })?.isFile()
    ? readFileSync(file, 'utf8')
    : undefined
}

/** A relative import's file, as the platform's bundler resolves it. */
export function relativeResolver(read: (file: string) => unknown, native = false) {
  return (from: string, specifier: string): string | undefined => {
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

/** What one file says of its exports. */
export interface ExportSurface {
  /** Every value name it exports itself, re-exported by name or defined. */
  exports: string[]
  reexports: { specifier: string; imported: string; exported: string }[]
  /** The specifier of each `export * from`. */
  stars: string[]
  /** Each module exported whole under one name: `export * as ui from './ui'`. */
  namespaces: { specifier: string; exported: string }[]
}

/**
 * The most segments a manifest's key has: `UI.Form.Field` is three. Also
 * what ends a namespace that holds itself.
 */
export const MAX_KEY_SEGMENTS = 4

export interface Definition {
  file: string
  /** The name `file` exports it under. */
  name: string
}

/**
 * Each name `entry` exports to the file that defines it, as ES modules
 * resolve one: a file's own exports win over `export *`, a star does not
 * pass on `default`, and two stars with two definitions of a name export
 * neither. A member of a module exported whole is named by its path,
 * `UI.Button`, as a caller's tag writes it. A bare specifier is another package's business and is left out.
 */
export function definitions(
  entry: string,
  surface: (file: string) => ExportSurface | undefined,
  resolve: (from: string, specifier: string) => string | undefined,
): Map<string, Definition> {
  const relative = (from: string, specifier: string) =>
    specifier.startsWith('.') ? resolve(from, specifier) : undefined

  // `'ambiguous'` has to travel up: a name two stars disagree on is not
  // rescued by a third.
  const define = (
    file: string,
    name: string,
    visited: Set<string>,
  ): Definition | 'ambiguous' | undefined => {
    const key = `${file}\u0000${name}`
    const shown = surface(file)
    if (!shown || visited.has(key)) return undefined
    visited.add(key)
    const reexport = shown.reexports.find((entry) => entry.exported === name)
    if (reexport) {
      const target = relative(file, reexport.specifier)
      return target ? define(target, reexport.imported, visited) : undefined
    }
    if (shown.exports.includes(name)) return { file, name }
    if (name === 'default') return undefined
    let found: Definition | undefined
    for (const specifier of shown.stars) {
      const target = relative(file, specifier)
      const next = target ? define(target, name, visited) : undefined
      if (next === 'ambiguous') return next
      if (!next) continue
      if (found && (found.file !== next.file || found.name !== next.name)) return 'ambiguous'
      found = next
    }
    return found
  }

  const list = (file: string, star: boolean, names: Set<string>, seen: Set<string>) => {
    if (seen.has(file)) return
    seen.add(file)
    const shown = surface(file)
    for (const name of shown?.exports ?? []) if (!star || name !== 'default') names.add(name)
    for (const specifier of shown?.stars ?? []) {
      const target = relative(file, specifier)
      if (target) list(target, true, names, seen)
    }
  }

  const published = (file: string, segments: number): Map<string, Definition> => {
    const names = new Set<string>()
    list(file, false, names, new Set())
    const out = new Map<string, Definition>()
    for (const name of names) {
      const found = define(file, name, new Set())
      if (!found || found === 'ambiguous') continue
      out.set(name, found)
      const whole = surface(found.file)?.namespaces.find((entry) => entry.exported === found.name)
      const target = whole && relative(found.file, whole.specifier)
      if (!target || segments === MAX_KEY_SEGMENTS) continue
      for (const [member, definition] of published(target, segments + 1))
        if (member !== 'default') out.set(`${name}.${member}`, definition)
    }
    return out
  }
  return published(entry, 1)
}
