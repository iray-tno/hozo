import { createContext, useContext, useLayoutEffect, useRef } from 'react'

// A control only reports to a boundary that already exists. A value import
// here would make Metro include the counter store in every control bundle.
import type { HozoSubtreeReporter, HozoSubtreeState } from './subtree-store.ts'

export const HozoSubtreeContext = createContext<HozoSubtreeReporter | null>(null)

/**
 * Reports an interactive control's state transitions (`pressed`, `hovered`,
 * `focused`, `focusVisible`) upward to the nearest enclosing `HozoSubtreeBoundary`.
 * No-op when no enclosing `focus-within:` / `has-*:` scope exists.
 */
export function useReportSubtreeInteraction(state: HozoSubtreeState): void {
  const reporter = useContext(HozoSubtreeContext)
  const prevRef = useRef<HozoSubtreeState | null>(null)
  const { pressed, hovered, focused, focusVisible } = state

  useLayoutEffect(() => {
    if (!reporter) {
      prevRef.current = null
      return
    }
    const next: HozoSubtreeState = { pressed, hovered, focused, focusVisible }
    const previous = prevRef.current
    prevRef.current = next
    reporter.reportTransition(previous, next)
  }, [reporter, pressed, hovered, focused, focusVisible])

  useLayoutEffect(() => {
    if (!reporter) return
    return () => {
      const previous = prevRef.current
      prevRef.current = null
      reporter.reportTransition(previous, null)
    }
  }, [reporter])
}
