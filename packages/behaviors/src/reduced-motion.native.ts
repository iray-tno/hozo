// Whether the reader asked for less motion, on Native. The setting is read
// asynchronously, so it counts as true until it arrives: nothing moves for a
// reader who turned motion off, even on the first frame.

import { AccessibilityInfo } from 'react-native'
import { useReducedMotionFromSource } from './reduced-motion-native-hook.ts'

/**
 * Whether the user has enabled reduced motion at the system level.
 *
 * Returns `true` until `AccessibilityInfo.isReduceMotionEnabled()` resolves,
 * so animations do not start and then stop.
 */
export function useReducedMotion(): boolean {
  return useReducedMotionFromSource(AccessibilityInfo)
}
