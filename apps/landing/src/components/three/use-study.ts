import { useEffect, useRef, useState } from 'react'
import type { PerspectiveCamera, Scene } from 'three'

/** What the scene of a study has to be able to do. */
export interface StudyScene {
  scene: Scene
  camera: PerspectiveCamera
  /** Take the size of the view. */
  fit(width: number, height: number): void
  /** Show at once what is on its way, with nothing moving. */
  show(): void
  /** Go on by itself. */
  play(seconds: number): void
  /** Move on only what has been set going. Returns whether anything is still moving. */
  advance(seconds: number): boolean
  dispose(): void
}

/**
 * Runs a scene for one mounted stage, while someone can see it and something
 * moves. `read` says which of its choices the scene is showing.
 *
 * Until the browser has answered whether its visitor wants less motion, that is
 * assumed: the other way round, an animation starts and then stops.
 */
export function useStudy<S extends StudyScene, Choice>(
  create: () => S,
  read: (study?: S) => Choice,
) {
  const stage = useRef<HTMLDivElement>(null)
  const [study, setStudy] = useState<S>()
  const [failed, setFailed] = useState(false)
  const [inView, setInView] = useState(false)
  const [reduced, setReduced] = useState(true)
  const [playing, setPlaying] = useState(false)
  // What someone asked for still arrives when the rest has stopped.
  const [arriving, setArriving] = useState(false)
  const [choice, setChoice] = useState(() => read())
  const ready = study !== undefined && !failed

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

  useEffect(() => {
    if (!study) return
    setPlaying(!reduced)
    setArriving(false)
    if (reduced) study.show()
  }, [study, reduced])

  return {
    stage,
    study,
    ready,
    failed,
    playing,
    moving: ready && inView && (playing || arriving),
    choice,
    fail() {
      setFailed(true)
    },
    toggle() {
      setPlaying(!playing)
      setArriving(false)
    },
    /** Set something going, and then `stay` with it or play on. */
    change(act: (study: S) => void, { stay = false } = {}) {
      if (!study) return
      const animated = playing || !reduced
      act(study)
      if (!animated) study.show()
      setArriving(animated)
      if (stay) setPlaying(false)
      setChoice(read(study))
    },
    frame(delta: number) {
      if (!study) return
      // After a frame that took long it goes on from where it was, and does not jump.
      const seconds = Math.min(delta, 0.1)
      if (playing) study.play(seconds)
      else if (!study.advance(seconds)) setArriving(false)
      setChoice(read(study))
    },
  }
}

export type StudyPlayer<S extends StudyScene, Choice> = ReturnType<typeof useStudy<S, Choice>>
