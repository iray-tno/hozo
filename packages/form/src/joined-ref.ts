import { type Ref, type RefObject, useCallback } from 'react'

/** A component's own ref to a field, beside the one its caller gave. */
export function useJoinedRef<T>(own: RefObject<T | null>, given: Ref<T> | undefined) {
  return useCallback(
    (node: T | null) => {
      own.current = node
      if (typeof given === 'function') {
        const cleanup = given(node)
        if (typeof cleanup === 'function') {
          return () => {
            own.current = null
            cleanup()
          }
        }
      } else if (given) given.current = node
      return undefined
    },
    [own, given],
  )
}
