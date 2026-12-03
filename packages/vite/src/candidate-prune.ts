// Narrows a production stylesheet to the candidates the build reached (#2483).
//
// The candidate universe is captured whole at startup, before any module graph
// exists (decision 012 point 4), so a package that ships its source -- as
// `@hozo/ui` does -- contributes every class any of its components uses. On
// the dashboard template that is 166 classes from components the app never
// renders. Which modules survive tree-shaking is known only once the chunks
// are rendered, so the rules are removed then, from the finished stylesheet.
//
// Removal only: no rank is recomputed and no rule moves, so the cascade among
// the rules that stay is the one the build already decided (decision 012
// point 3).

import path from 'node:path'
import { type CandidateCache, openCandidateCache } from '@hozo/compiler'
import type { OwnerPackageContributions } from '@hozo/compiler/project'

/** Block at-rules whose contents are rules, and may contain dead ones. */
const GROUPING = new Set(['media', 'supports', 'layer', 'container', 'scope', 'starting-style'])

/**
 * `css` without the selectors that need a class in `dead`, and without a rule
 * none of whose selectors are left; `removed` counts selectors. Only a class
 * outside every bracket and pseudo-class argument counts: there the selector
 * matches only an element that carries it, while `:not(.x)` matches precisely
 * the elements that do not, and `:is(.x, .y)` can match without it.
 */
export function pruneDeadClassRules(
  css: string,
  dead: ReadonlySet<string>,
): { css: string; removed: number } {
  let removed = 0
  const walk = (text: string): string => {
    let out = ''
    let index = 0
    while (index < text.length) {
      const start = index
      index = skipTrivia(text, index)
      out += text.slice(start, index)
      if (index >= text.length) break
      const open = preludeEnd(text, index)
      if (open >= text.length) {
        out += text.slice(index)
        break
      }
      const prelude = text.slice(index, open)
      if (text[open] === ';') {
        out += text.slice(index, open + 1)
        index = open + 1
        continue
      }
      const close = blockEnd(text, open)
      const body = text.slice(open + 1, close)
      index = close + 1
      if (prelude.startsWith('@')) {
        const name = /^@([\w-]+)/.exec(prelude)?.[1]?.toLowerCase() ?? ''
        if (!GROUPING.has(name)) {
          out += `${prelude}{${body}}`
          continue
        }
        const inner = walk(body)
        // A group whose rules all went says nothing; a named `@layer` with
        // nothing in it is kept, since its position can fix the layer order.
        if (inner.trim() === '' && body.trim() !== '' && name !== 'layer') continue
        out += `${prelude}{${inner}}`
        continue
      }
      const selectors = splitTopLevel(prelude)
      const kept = selectors.filter((selector) => !needsDeadClass(selector, dead))
      removed += selectors.length - kept.length
      if (kept.length === 0) continue
      out += `${kept.length === selectors.length ? prelude : kept.join(',')}{${body}}`
    }
    return out
  }
  const next = walk(css)
  return { css: removed ? next : css, removed }
}

function skipTrivia(text: string, index: number): number {
  while (index < text.length) {
    if (/\s/.test(text[index] as string)) index++
    else if (text.startsWith('/*', index)) {
      const end = text.indexOf('*/', index + 2)
      index = end < 0 ? text.length : end + 2
    } else break
  }
  return index
}

/** Index just past a string, comment or escape starting at `index`, or `index`. */
function skipOpaque(text: string, index: number): number {
  const char = text[index]
  if (char === '\\') return index + 2
  if (char === '"' || char === "'") {
    let at = index + 1
    while (at < text.length && text[at] !== char) at += text[at] === '\\' ? 2 : 1
    return at + 1
  }
  if (char === '/' && text[index + 1] === '*') {
    const end = text.indexOf('*/', index + 2)
    return end < 0 ? text.length : end + 2
  }
  return index
}

/** The `{` or `;` that ends the prelude starting at `index`. */
function preludeEnd(text: string, index: number): number {
  let depth = 0
  while (index < text.length) {
    const skipped = skipOpaque(text, index)
    if (skipped !== index) {
      index = skipped
      continue
    }
    const char = text[index]
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (depth === 0 && (char === '{' || char === ';')) return index
    index++
  }
  return text.length
}

/** The `}` matching the `{` at `open`. */
function blockEnd(text: string, open: number): number {
  let depth = 0
  let index = open
  while (index < text.length) {
    const skipped = skipOpaque(text, index)
    if (skipped !== index) {
      index = skipped
      continue
    }
    if (text[index] === '{') depth++
    else if (text[index] === '}' && --depth === 0) return index
    index++
  }
  return text.length - 1
}

function splitTopLevel(prelude: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  let index = 0
  while (index < prelude.length) {
    const skipped = skipOpaque(prelude, index)
    if (skipped !== index) {
      index = skipped
      continue
    }
    const char = prelude[index]
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (char === ',' && depth === 0) {
      parts.push(prelude.slice(start, index))
      start = index + 1
    }
    index++
  }
  parts.push(prelude.slice(start))
  return parts
}

function needsDeadClass(selector: string, dead: ReadonlySet<string>): boolean {
  let depth = 0
  let index = 0
  while (index < selector.length) {
    const char = selector[index]
    if (char === '.' && depth === 0) {
      const [name, end] = readIdent(selector, index + 1)
      if (dead.has(name)) return true
      index = end
      continue
    }
    const skipped = skipOpaque(selector, index)
    if (skipped !== index) {
      index = skipped
      continue
    }
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    index++
  }
  return false
}

/** The unescaped identifier starting at `index`, and the index after it. */
function readIdent(text: string, index: number): [string, number] {
  let name = ''
  while (index < text.length) {
    const char = text[index] as string
    if (char === '\\') {
      const hex = /^[0-9a-fA-F]{1,6}/.exec(text.slice(index + 1, index + 7))?.[0]
      if (hex) {
        name += String.fromCodePoint(Number.parseInt(hex, 16))
        index += 1 + hex.length
        // One whitespace after a hex escape belongs to the escape.
        if (/\s/.test(text[index] ?? '')) index++
      } else {
        name += text[index + 1] ?? ''
        index += 2
      }
      continue
    }
    if (/[\w-]/.test(char) || char.charCodeAt(0) >= 0x80) {
      name += char
      index++
      continue
    }
    break
  }
  return [name, index]
}

export interface ReachedCandidateInputs {
  /** The captured carriers' contributions, as `scanProject` merged them. */
  contributions: OwnerPackageContributions | undefined
  /** Candidates kept whatever the graph says, such as owner contributions. */
  pinned: readonly string[]
  /** The project's candidate cache: authored files and transformed ones. */
  cache: CandidateCache
  sources: readonly string[] | undefined
  /** Every file whose scan record the cache may hold. */
  scanned: Iterable<string>
  /** Absolute paths of the modules that kept code after tree-shaking. */
  rendered: ReadonlySet<string>
  /** A rendered module's code, for one the cache holds no record of. */
  renderedCode: (file: string) => string | null
  /** Text the bundle serves outside its modules, such as HTML entries. */
  extra: Iterable<string>
}

/**
 * The candidates the stylesheet can drop: contributed by a package that ships
 * its source for this build to compile, and found nowhere the finished build
 * can put a class -- not in the project's own files, not in a package module
 * that kept code, not in any other rendered module, not in an HTML entry.
 *
 * A class that reaches the page only as text from outside the bundle (fetched
 * data, a script in `public/`) is the one case this cannot see. Writing it
 * literally anywhere in the project keeps it, as it would for Tailwind.
 */
export function unreachedCandidates(inputs: ReachedCandidateInputs): Set<string> {
  const { contributions } = inputs
  if (contributions?.status !== 'complete') return new Set()
  const pruned = contributions.instances.filter((row) => row.data.compiledByConsumer)
  if (!pruned.length) return new Set()
  const prunedInstance = (file: string) =>
    pruned.some((row) => {
      const relative = path.relative(row.instance, file)
      return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
    })

  const kept = openCandidateCache(undefined, inputs.sources ? [...inputs.sources] : undefined)
  // Through the scanner, as the manifest's own contribution is, so a token is
  // recognised here exactly when it is recognised there.
  const pin = (id: string, names: readonly string[]) => {
    if (names.length) kept.scanFile(id, `export default ${JSON.stringify(names)}`, 0)
  }
  pin(
    '\0hozo-kept-packages',
    contributions.instances
      .filter((row) => !row.data.compiledByConsumer)
      .flatMap((row) => row.data.candidates),
  )
  pin('\0hozo-kept-pinned', inputs.pinned)
  const seen = new Set<string>()
  const record = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    const exported = inputs.cache.exportFile(file)
    if (exported !== null) {
      kept.importFile(file, exported, 0)
      return
    }
    const code = inputs.renderedCode(file)
    if (code !== null) kept.scanFile(file, code, 0)
  }
  for (const file of inputs.scanned)
    if (!prunedInstance(file) || inputs.rendered.has(file)) record(file)
  for (const file of inputs.rendered) record(file)
  let extra = 0
  for (const text of inputs.extra) kept.scanFile(`\0hozo-kept-extra-${extra++}`, text, 0)

  const reached = new Set(kept.candidates())
  const dead = new Set<string>()
  for (const row of pruned)
    for (const name of row.data.candidates) if (!reached.has(name)) dead.add(name)
  return dead
}
