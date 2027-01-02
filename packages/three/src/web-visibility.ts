import { type RefObject, useEffect, useState } from 'react'

/**
 * Reports whether a Web element is intersecting the viewport while the page
 * is visible. Falls back to `true` when `IntersectionObserver` or `document`
 * is unavailable (SSR or non-DOM unit tests) so callers keep drawing there.
 * `generation` changes when the caller puts another element in `ref`.
 */
export function useWebElementVisible(
  ref: RefObject<Element | null>,
  active: boolean,
  generation = 0,
): boolean {
  const canObserve = typeof IntersectionObserver === 'function' && typeof document !== 'undefined'
  const [visible, setVisible] = useState(() => !canObserve)

  useEffect(() => {
    void generation
    if (!active) {
      setVisible(!canObserve)
      return
    }
    if (!canObserve) {
      setVisible(true)
      return
    }
    const element = ref.current
    if (!element) return
    let intersecting = false
    const update = () => setVisible(intersecting && !document.hidden)
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      if (!entry) return
      intersecting = entry.isIntersecting
      update()
    })
    observer.observe(element)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [active, canObserve, generation, ref])

  return canObserve ? visible : true
}
