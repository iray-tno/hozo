// The page's colour scheme on Web, for a `{ light, dark }` palette. Light
// without a browser, so server rendering and the first client pass agree;
// the client then corrects it.
//
// The page's own `color-scheme` comes first: a site with a light/dark switch
// sets it on the root (Starlight, for one, writes `color-scheme: light` or
// `dark` from its `data-theme`), and the palette has to agree with the
// `light-dark()` colours and form controls around the chart. Only a page
// that offers both, or says nothing, leaves it to the reader's preference.

import { useSyncExternalStore } from 'react'
import type { ColorScheme } from './theme.tsx'

const QUERY = '(prefers-color-scheme: dark)'

function query(): MediaQueryList | undefined {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : undefined
}

/** `light` or `dark` when the root declares exactly one, otherwise undefined. */
function declared(): ColorScheme | undefined {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return undefined
  const value = getComputedStyle(document.documentElement).colorScheme?.trim()
  // `only light` pins the scheme as `light` does.
  const words = value?.split(/\s+/).filter((word) => word !== 'only') ?? []
  return words.length === 1 && (words[0] === 'light' || words[0] === 'dark') ? words[0] : undefined
}

/**
 * The last answer, until something may have changed it. Reading the root's
 * computed style recalculates styles, and the snapshot is read on every
 * render: each step of the active datum is one.
 */
let current: ColorScheme | undefined

function snapshot(): ColorScheme {
  current ??= declared() ?? (query()?.matches ? 'dark' : 'light')
  return current
}

function subscribe(listener: () => void) {
  // Nothing watched while no chart was mounted, so a newly mounted one asks again.
  current = undefined
  const changed = () => {
    current = undefined
    listener()
  }
  const list = query()
  list?.addEventListener?.('change', changed)
  // A switch changes the root's class, `data-*` or style; the root's
  // attributes cover the ways sites do it.
  const observer =
    typeof MutationObserver === 'function' && typeof document !== 'undefined'
      ? new MutationObserver(changed)
      : undefined
  observer?.observe(document.documentElement, { attributes: true })
  return () => {
    list?.removeEventListener?.('change', changed)
    observer?.disconnect()
  }
}

export function useSystemScheme(): ColorScheme {
  return useSyncExternalStore(subscribe, snapshot, () => 'light')
}
