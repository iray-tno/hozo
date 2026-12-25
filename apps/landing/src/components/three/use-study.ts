import { useEffect, useRef, useState } from 'react'

/**
 * A scene for one mounted stage, whether that stage can be seen, and whether
 * its visitor has asked for less motion. Until the browser has answered, less
 * motion is assumed: the other way round, an animation starts and then stops.
 */
export function useStudy<Study extends { dispose(): void }>(create: () => Study) {
  const stage = useRef<HTMLDivElement>(null)
  const [study, setStudy] = useState<Study>()
  const [inView, setInView] = useState(false)
  const [reduced, setReduced] = useState(true)

  useEffect(() => {
    const made = create()
    setStudy(made)

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateReduced = () => setReduced(media.matches)
    updateReduced()
    media.addEventListener('change', updateReduced)

    let intersecting = false
    const updateInView = () => setInView(intersecting && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting
      updateInView()
    })
    if (stage.current) observer.observe(stage.current)
    document.addEventListener('visibilitychange', updateInView)

    return () => {
      observer.disconnect()
      media.removeEventListener('change', updateReduced)
      document.removeEventListener('visibilitychange', updateInView)
      made.dispose()
    }
  }, [create])

  return { stage, study, inView, reduced }
}
