// The manifest's `surfaceContrast` channel (#2531): per export, either a
// self-painted surface's default background token (`Dialog`, `Card`) or a
// transparent-surface component's themed text token (`Switch`, `Field`).

import { summarizeSurfaceContrast, summarizeTextForwarding } from './index.ts'
import type { SurfaceContrast, SurfaceContrastEntry } from './owner-package.ts'
import { definitions, readFromDisk, relativeResolver } from './package-exports.ts'

export type { SurfaceContrast, SurfaceContrastEntry }

export interface SurfaceContrastOptions {
  /** The package's entry module, absolute. */
  entry: string
  readSource?: (file: string) => string | undefined
}

/** Derives the `surfaceContrast` channel for a package, sorted by export. */
export function buildSurfaceContrast(options: SurfaceContrastOptions): SurfaceContrast {
  const read = options.readSource ?? readFromDisk
  const surface = (file: string) => {
    const source = read(file)
    return source === undefined ? undefined : summarizeTextForwarding(source)
  }
  const cache = new Map<string, ReturnType<typeof summarizeSurfaceContrast>>()
  const summarize = (file: string) => {
    let entries = cache.get(file)
    if (!entries) {
      const source = read(file)
      entries = source === undefined ? [] : summarizeSurfaceContrast(source)
      cache.set(file, entries)
    }
    return entries
  }

  const out: SurfaceContrast = {}
  for (const [as, { file, name }] of definitions(options.entry, surface, relativeResolver(read))) {
    const match = summarize(file).find((entry) => entry.name === name)
    if (!match) continue
    const row: SurfaceContrastEntry = {
      ...(match.defaultBackground ? { defaultBackground: match.defaultBackground } : {}),
      ...(match.backgroundProp ? { backgroundProp: match.backgroundProp } : {}),
      ...(match.textToken ? { textToken: match.textToken } : {}),
      ...(match.textOverrideProps.length > 0
        ? { textOverrideProps: [...match.textOverrideProps] }
        : {}),
      ...(match.requiredProp ? { requiredProp: match.requiredProp } : {}),
    }
    if (row.defaultBackground || row.textToken) out[as] = row
  }

  return Object.fromEntries(
    Object.keys(out)
      .sort()
      .map((key) => [key, out[key]!]),
  )
}
