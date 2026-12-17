import { createElement, type ReactNode } from 'react'

// The compiled stylesheet's rule for `data-hozo-text`
// (`crates/hozo_web/src/runtime-text-base.css`; `runtime-text.test.ts` holds
// the two together): a line break in a string is kept, as React Native does.
const resource = createElement(
  'style',
  { href: 'hozo-text', precedence: 'hozo-base' },
  '@layer base{:where([data-hozo-text]){white-space-collapse:preserve}}',
)

/**
 * The rule an uncompiled text element needs, or `undefined` when its own
 * strings hold nothing CSS would collapse. The element is marked
 * `data-hozo-text` when there is one. The compiler cannot see the strings, so
 * it marks every text whose children it cannot read.
 */
export function hozoRuntimeText(children: ReactNode) {
  return collapses(children) ? resource : undefined
}

function collapses(children: ReactNode): boolean {
  return Array.isArray(children)
    ? children.some(collapses)
    : typeof children === 'string' && /\n| {2}/.test(children)
}
