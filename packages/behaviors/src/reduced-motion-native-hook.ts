import { useEffect, useState } from 'react'

export interface ReducedMotionSource {
  isReduceMotionEnabled(): Promise<boolean>
  addEventListener(
    eventName: 'reduceMotionChanged',
    handler: (enabled: boolean) => void,
  ): { remove(): void }
}

/** Subscribe to React Native's reduced-motion preference with stale-promise protection. */
export function observeNativeReducedMotion(
  source: ReducedMotionSource,
  onChange: (enabled: boolean) => void,
): () => void {
  let live = true
  source.isReduceMotionEnabled().then((value) => {
    if (live) onChange(value)
  })
  const subscription = source.addEventListener('reduceMotionChanged', onChange)
  return () => {
    live = false
    subscription.remove()
  }
}

/**
 * Shared React Native implementation of `useReducedMotion`, accepting the
 * `AccessibilityInfo` surface so it can be unit-tested in Node without loading
 * React Native's Flow entrypoint.
 */
export function useReducedMotionFromSource(source: ReducedMotionSource): boolean {
  const [reduced, setReduced] = useState(true)
  useEffect(() => observeNativeReducedMotion(source, setReduced), [source])
  return reduced
}
