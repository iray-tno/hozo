/**
 * Joins an element's base class list with any active state class lists on the Web.
 *
 * When the base list carries `hozo-candidate-owner`, any state list that
 * arrived uncompiled (for example through a wrapper's `...rest` spread) gets
 * the `hozo-s:` copies its tokens need to sit in the state tier (decision 009,
 * #3125). Already-marked tokens and plain non-Hozo strings stay as written.
 */
export function joinStateClasses(
  base: string | undefined,
  ...states: (string | false | null | undefined)[]
): string | undefined {
  const active = states.filter((list): list is string => Boolean(list))
  if (active.length === 0) return base || undefined
  const owned = Boolean(base?.includes('hozo-candidate-owner'))
  const parts: string[] = []
  if (base) parts.push(base)
  for (const list of active) {
    if (!owned) {
      parts.push(list)
      continue
    }
    const tokens = list.split(/\s+/).filter(Boolean)
    const seen = new Set(tokens)
    for (const token of tokens) {
      if (token.startsWith('hozo-')) continue
      const copy = `hozo-s:${token}`
      if (!seen.has(copy)) {
        tokens.push(copy)
        seen.add(copy)
      }
    }
    parts.push(tokens.join(' '))
  }
  return parts.join(' ') || undefined
}
