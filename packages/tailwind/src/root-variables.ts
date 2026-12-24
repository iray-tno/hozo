import type { AtRule, Container, Document, Rule } from 'postcss'
import { parse } from 'postcss'

/**
 * The custom properties a stylesheet sets on the document root, outside
 * `@theme`.
 *
 * shadcn/ui keeps its values there and points the theme at them:
 *
 *   @theme inline { --color-primary: var(--primary); }
 *   :root { --primary: oklch(0.205 0 0); }
 *   .dark { --primary: oklch(0.922 0 0); }
 *
 * On the Web that needs no reading: the browser follows the reference.
 * React Native has no custom properties, and Hozo compiles a radius to a
 * number on both platforms, so both need the value at build time.
 */
export interface RootVariables {
  light: Map<string, string>
  /** What the dark selector or media query sets, over `light`. */
  dark: Map<string, string>
}

const ROOT = String.raw`(?::root|:host|html|\*)`
const DARK = String.raw`(?:\.dark|\[(?:class|data-theme|data-mode|data-color-scheme)[~*^$|]?=["']?dark["']?\])`
const LIGHT_SELECTOR = new RegExp(`^${ROOT}$`)
const DARK_SELECTOR = new RegExp(`^(?:${ROOT}?${DARK}|${DARK}${ROOT})$`)
const DARK_QUERY = /^\(\s*prefers-color-scheme\s*:\s*dark\s*\)$/i

/** `sheets` in the order they apply: an import before what imports it. */
export function readRootVariables(sheets: readonly string[]): RootVariables {
  const variables: RootVariables = { light: new Map(), dark: new Map() }
  for (const css of sheets) {
    parse(css).walkDecls(/^--/, (declaration) => {
      const scheme = schemeOf(declaration.parent)
      if (scheme) variables[scheme].set(declaration.prop, declaration.value.trim())
    })
  }
  return variables
}

/**
 * Which scheme a block applies to, or `undefined` when it is not the root's:
 * a component's own variable, a print rule, a breakpoint. `@theme` is not
 * here either: Tailwind has already read it.
 */
function schemeOf(node: Container | Document | undefined): keyof RootVariables | undefined {
  let root = false
  let dark = false
  for (let at = node; at && at.type !== 'root' && at.type !== 'document'; at = at.parent) {
    if (at.type === 'rule') {
      const selectors = (at as Rule).selectors.map((selector) => selector.trim())
      if (selectors.some((selector) => LIGHT_SELECTOR.test(selector))) root = true
      else if (selectors.some((selector) => DARK_SELECTOR.test(selector))) root = dark = true
      else return undefined
    } else if (at.type === 'atrule') {
      const { name, params } = at as AtRule
      if (name === 'media' && DARK_QUERY.test(params.trim())) dark = true
      else if (name === 'variant' && params.trim() === 'dark') dark = true
      else if (name !== 'layer') return undefined
    }
  }
  return root ? (dark ? 'dark' : 'light') : undefined
}
