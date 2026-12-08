// Rules for the requests a map makes for its style, tiles, glyphs and
// sprites: rewrite a URL, add a query parameter, add a header. They are data
// rather than maplibre-gl's `transformRequest` function, because
// `@maplibre/maplibre-react-native` applies requests in native code and
// takes only rules of this kind. The Web half applies the same rules, in the
// order and with the meaning the binding gives them.

import type { RequestTransform } from './types.js'

function source(pattern: RegExp | string): string {
  if (typeof pattern === 'string') return pattern
  if (pattern.flags) {
    // The binding compiles the pattern in Kotlin and Swift, which take
    // inline flags such as `(?i)` but not JavaScript's.
    throw new Error(
      `@hozo/maps: request transform pattern /${pattern.source}/${pattern.flags} has flags; write them inline, as (?i), or drop them.`,
    )
  }
  return pattern.source
}

/** The pattern as the binding receives it: a string, with flags refused. */
export function patternSource(pattern: RegExp | string | undefined): string | undefined {
  return pattern === undefined ? undefined : source(pattern)
}

/** Refuses, at render, a rule the binding would refuse. */
export function checkRequestTransforms(rules: readonly RequestTransform[] | undefined) {
  for (const rule of rules ?? []) {
    patternSource(rule.match)
    if (rule.type === 'url') patternSource(rule.find)
  }
}

function matches(match: RegExp | string | undefined, url: string): boolean {
  return match === undefined || new RegExp(source(match)).test(url)
}

/**
 * Applies `rules` to `url` as the binding does: every URL rewrite in order,
 * each replacing all of its matches and each tested against the URL the
 * previous one left; then query parameters, which replace a value already
 * there; then headers.
 */
export function applyRequestTransforms(
  rules: readonly RequestTransform[],
  url: string,
): { url: string; headers: Record<string, string> } {
  let current = url
  for (const rule of rules) {
    if (rule.type !== 'url' || !matches(rule.match, current)) continue
    const next = current.replace(new RegExp(source(rule.find), 'g'), rule.replace)
    // The binding keeps the previous URL when a rewrite produces an invalid one.
    if (URL.canParse(next)) current = next
  }
  for (const rule of rules) {
    if (rule.type !== 'searchParam' || !matches(rule.match, current)) continue
    const parsed = new URL(current)
    parsed.searchParams.set(rule.name, rule.value)
    current = parsed.toString()
  }
  const headers: Record<string, string> = {}
  for (const rule of rules) {
    if (rule.type === 'header' && matches(rule.match, current)) headers[rule.name] = rule.value
  }
  return { url: current, headers }
}
