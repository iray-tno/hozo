export interface Drag1DOptions {
  axis: 'x' | 'y'
  /**
   * Report movement across the axis too, as `details.cross`: a drag along one
   * axis has no use for it and would hear about moves that change nothing.
   */
  reportCross?: boolean
  disabled?: boolean
  /** Native can wait for movement so a Pressable still receives ordinary taps. */
  nativeActivationDistance?: number
  /**
   * Validate measured geometry before starting a session. `at` is where the
   * pointer went down: from the viewport's corner on the Web, and from the
   * root view's on Native, as `measure` reports `pageX` and `pageY`.
   */
  canStart?: (at: { x: number; y: number }) => boolean
  /** Horizontal deltas follow the platform's writing direction. */
  onStart?: () => void
  onMove?: (delta: number, details: Drag1DDetails) => void
  onEnd?: (delta: number, details: Drag1DDetails) => void
  onCancel?: () => void
}

export interface Drag1DDetails {
  /** Pixels per millisecond along the same logical axis as delta. */
  velocity: number
  /**
   * With `reportCross`, how far the pointer has moved along the other axis, in
   * physical pixels: to the right, or down.
   */
  cross?: number
}

/** Shared lifecycle: moves are coalesced, but release always flushes its final delta. */
export function createDrag1DSession(
  options: () => Drag1DOptions,
  schedule: (callback: () => void) => number,
  unschedule: (id: number) => void,
) {
  let active = false
  let pending: number | undefined
  let delta = 0
  let delivered = 0
  let deliveredCross = 0
  let details: Drag1DDetails = { velocity: 0 }
  const flush = () => {
    if (pending !== undefined) unschedule(pending)
    pending = undefined
    const cross = details.cross ?? 0
    if (active && (delta !== delivered || cross !== deliveredCross)) {
      delivered = delta
      deliveredCross = cross
      options().onMove?.(delta, details)
    }
  }
  const cancel = () => {
    if (!active) return
    active = false
    if (pending !== undefined) unschedule(pending)
    pending = undefined
    options().onCancel?.()
  }
  return {
    get active() {
      return active
    },
    start(at: { x: number; y: number }) {
      if (active || options().disabled || options().canStart?.(at) === false) return false
      active = true
      delta = delivered = deliveredCross = 0
      details = { velocity: 0 }
      options().onStart?.()
      return active
    },
    move(next: number, sample: Drag1DDetails = { velocity: 0 }) {
      if (!active) return
      if (options().disabled) return cancel()
      delta = next
      details = sample
      if (pending === undefined) pending = schedule(flush)
    },
    end(next: number, sample: Drag1DDetails = details) {
      if (!active) return
      if (options().disabled) return cancel()
      delta = next
      details = sample
      flush()
      if (!active) return
      active = false
      options().onEnd?.(delta, details)
    },
    cancel,
  }
}
