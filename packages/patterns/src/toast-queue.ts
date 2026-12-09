/**
 * The toast queue both platforms share (#2657): which toasts are showing,
 * which wait, and when each one leaves.
 *
 * A toast is a message that appears without being asked for and goes away by
 * itself. The part that is easy to get wrong is the going away. WCAG 2.2.1
 * (Timing Adjustable) asks that a person can stop the clock, so the clock
 * here stops whenever anyone might be reading or reaching for a toast: while
 * the pointer is over them, while focus is inside them, while the page is
 * hidden, and -- on React Native -- for a toast with an action, for as long as
 * a screen reader is on, since a reader moving to the action takes longer
 * than any timeout. Paused time is not spent: a toast resumed after a pause
 * has what it had left, not a fresh five seconds and not none.
 *
 * Nothing here moves focus. A toast that took focus would pull a person out of
 * what they were doing for a message they did not ask for; it is announced
 * instead, and the platform halves decide how.
 *
 * This module is plain state and timers, with no DOM and no React Native, so
 * the rules are tested once.
 */

import {
  createContext,
  createElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

export type HozoToastTone = 'neutral' | 'danger'

export interface HozoToastAction {
  /** The button's words: "Undo", "View". */
  label: string
  onPress: () => void
}

export interface HozoToastOptions {
  /** `danger` is announced assertively and drawn in the danger colours. */
  tone?: HozoToastTone
  /**
   * One button besides dismiss. Pressing it dismisses the toast. A toast
   * with an action stays twice as long by default, since reaching a button
   * takes longer than reading a line.
   */
  action?: HozoToastAction
  /**
   * How long it shows before leaving by itself, in milliseconds. `Infinity`
   * keeps it until it is dismissed.
   */
  duration?: number
}

export interface HozoToast {
  id: string
  message: string
  tone: HozoToastTone
  action?: HozoToastAction
  duration: number
}

export interface HozoToastHandle {
  /** Shows a message and returns its id, for `dismiss`. */
  show: (message: string, options?: HozoToastOptions) => string
  dismiss: (id: string) => void
}

export interface HozoToastProviderProps {
  children?: ReactNode
  /** The default time a toast shows, in milliseconds. 5000 unless given. */
  duration?: number
  /** How many show at once; the rest wait their turn. 3 unless given. */
  max?: number
}

/** Why the clock is stopped; the clock runs only when the set is empty. */
export type HozoToastPause = 'hover' | 'focus' | 'hidden' | 'reader'

export interface HozoToastAnnouncement {
  id: string
  message: string
  tone: HozoToastTone
}

export interface HozoToastState {
  visible: HozoToast[]
  /** Toasts waiting for a place, oldest first. */
  waiting: number
  dismiss: (id: string) => void
  /** Starts or ends one reason for the clock to stop. */
  pause: (reason: HozoToastPause, paused: boolean) => void
  /**
   * The least time any toast shows, whatever it asked for: a platform setting
   * a person chose (Android's accessibility timeout). 0 unless set.
   */
  setMinimumDuration: (ms: number) => void
  /**
   * Messages to say, oldest first, kept to the last few. Every one is kept
   * rather than only the latest: two toasts shown in one tick are two things
   * to hear.
   */
  announcements: readonly HozoToastAnnouncement[]
}

interface Store extends HozoToastHandle, HozoToastState {}

const ToastContext = createContext<Store | null>(null)

let counter = 0
const nextId = () => `hozo-toast-${++counter}`

/**
 * Owns the queue and the clocks. Put it once near the root; `useToast` shows
 * a message from anywhere below, and a `ToastViewport` draws them.
 */
export function HozoToastProvider({ children, duration = 5000, max = 3 }: HozoToastProviderProps) {
  const [queue, setQueue] = useState<HozoToast[]>([])
  const [reasons, setReasons] = useState<ReadonlySet<HozoToastPause>>(new Set())
  const [minimum, setMinimumDuration] = useState(0)
  const [announcements, setAnnouncements] = useState<readonly HozoToastAnnouncement[]>([])
  // Per toast: what is left of its time, and when its clock last started.
  const clocks = useRef(new Map<string, { left: number; since: number | null }>())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer !== undefined) clearTimeout(timer)
    timers.current.delete(id)
    clocks.current.delete(id)
    setQueue((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback(
    (message: string, options: HozoToastOptions = {}) => {
      const id = nextId()
      const tone = options.tone ?? 'neutral'
      const toast: HozoToast = {
        id,
        message,
        tone,
        action: options.action,
        duration: options.duration ?? (options.action ? duration * 2 : duration),
      }
      setQueue((current) => [...current, toast])
      setAnnouncements((current) => [...current.slice(-9), { message, tone, id }])
      return id
    },
    [duration],
  )

  const pause = useCallback((reason: HozoToastPause, paused: boolean) => {
    setReasons((current) => {
      if (current.has(reason) === paused) return current
      const next = new Set(current)
      if (paused) next.add(reason)
      else next.delete(reason)
      return next
    })
  }, [])

  const visible = useMemo(() => queue.slice(0, max), [queue, max])
  const running = reasons.size === 0

  // Starts the clocks of the toasts that are showing, and stops them all
  // while anything pauses them. A toast's clock only starts once it is
  // showing: time spent waiting for a place is not time it was seen.
  useEffect(() => {
    const now = Date.now()
    for (const toast of visible) {
      let clock = clocks.current.get(toast.id)
      if (!clock) {
        clock = { left: Math.max(toast.duration, minimum), since: null }
        clocks.current.set(toast.id, clock)
      }
      if (running && clock.since === null && Number.isFinite(clock.left)) {
        clock.since = now
        const id = toast.id
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), Math.max(0, clock.left)),
        )
      } else if (!running && clock.since !== null) {
        clock.left -= now - clock.since
        clock.since = null
        const timer = timers.current.get(toast.id)
        if (timer !== undefined) clearTimeout(timer)
        timers.current.delete(toast.id)
      }
    }
  }, [visible, running, dismiss, minimum])

  useEffect(
    () => () => {
      for (const timer of timers.current.values()) clearTimeout(timer)
    },
    [],
  )

  const store = useMemo<Store>(
    () => ({
      show,
      dismiss,
      pause,
      setMinimumDuration,
      visible,
      waiting: queue.length - visible.length,
      announcements,
    }),
    [show, dismiss, pause, visible, queue.length, announcements],
  )
  return createElement(ToastContext.Provider, { value: store }, children)
}

/** Shows and dismisses toasts. Throws outside a `ToastProvider`. */
export function useToast(): HozoToastHandle {
  const store = useContext(ToastContext)
  if (!store) throw new Error('useToast needs a ToastProvider above it')
  return useMemo(() => ({ show: store.show, dismiss: store.dismiss }), [store.show, store.dismiss])
}

/** @internal What a viewport draws and the clock controls it needs. */
export function useToastState(): HozoToastState {
  const store = useContext(ToastContext)
  if (!store) throw new Error('ToastViewport needs a ToastProvider above it')
  return store
}
