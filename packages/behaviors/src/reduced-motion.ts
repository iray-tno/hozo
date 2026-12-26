// Whether the reader asked for less motion, on Web. Returns true without a
// browser, so server rendering and the first client pass agree and nothing
// moves before the answer is known.

import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function query(): MediaQueryList | undefined {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : undefined
}

export function getReducedMotionSnapshot(): boolean {
  return query()?.matches ?? true
}

export function subscribeReducedMotion(listener: () => void): () => void {
  const list = query()
  list?.addEventListener?.('change', listener)
  return () => list?.removeEventListener?.('change', listener)
}

/**
 * Whether the user has enabled reduced motion at the system level.
 *
 * Returns `true` during SSR and on the first render before the preference is
 * known, so animations do not start and then stop.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotionSnapshot, () => true)
}
