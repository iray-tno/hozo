import { useEffect, useRef, useState } from 'react'

/**
 * What an alert dialog does with an answer, shared by both halves (#2929).
 *
 * An answer counts once. A dialog stays drawn while it animates out, with its
 * buttons still under the pointer, so one that is already closing takes none.
 * And a confirmation that returned a promise is still being carried out until
 * it settles: neither button, nor Escape, nor Android's Back answers it again.
 *
 * A rejection only gives the buttons back. It is not swallowed: `finally`
 * passes it on, so it reaches the application's own error reporting as any
 * unhandled rejection does.
 */
export function useAlertAnswer(
  open: boolean,
  onConfirm: (() => void) | (() => Promise<unknown>) | undefined,
  onCancel: (() => void) | undefined,
) {
  const [pending, setPending] = useState(false)
  // The confirmation being waited for. A ref as well as the state, because two
  // presses can arrive before React has drawn the buttons disabled.
  const running = useRef<Promise<unknown> | null>(null)

  // Closed by the application while it waited: whatever opens next is a new
  // question, and the old promise has nothing to say about it.
  useEffect(() => {
    if (open) return
    running.current = null
    setPending(false)
  }, [open])

  return {
    pending: open && pending,
    confirm() {
      if (!open || running.current) return
      const result = onConfirm?.()
      if (typeof result !== 'object' || typeof result?.then !== 'function') return
      const waiting = Promise.resolve(result)
      running.current = waiting
      setPending(true)
      void waiting.finally(() => {
        if (running.current !== waiting) return
        running.current = null
        setPending(false)
      })
    },
    cancel() {
      if (!open || running.current) return
      onCancel?.()
    },
  }
}
