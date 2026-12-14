import { useEffect, useMemo, useRef, useState } from 'react'
import {
  I18nManager,
  PanResponder,
  type PanResponderGestureState,
  type PanResponderInstance,
} from 'react-native'
import { createDrag1DSession, type Drag1DOptions } from './drag-1d-session.ts'

export type { Drag1DDetails, Drag1DOptions } from './drag-1d-session.ts'

export function useDrag1D(options: Drag1DOptions): {
  dragging: boolean
  handlers: PanResponderInstance['panHandlers']
} {
  const live = useRef(options)
  live.current = options
  const [dragging, setDragging] = useState(false)
  const session = useMemo(
    () =>
      createDrag1DSession(
        () => live.current,
        (callback) => requestAnimationFrame(callback),
        (id) => cancelAnimationFrame(id),
      ),
    [],
  )
  const responder = useMemo(() => {
    let axis: 'x' | 'y' = 'x'
    let sign = 1
    const delta = (dx: number, dy: number) => (axis === 'x' ? dx : dy) * sign
    const sample = (state: PanResponderGestureState) => {
      const velocity = ((axis === 'x' ? state.vx : state.vy) ?? 0) * sign
      return live.current.reportCross
        ? { velocity, cross: axis === 'x' ? state.dy : state.dx }
        : { velocity }
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () =>
        !live.current.disabled && (live.current.nativeActivationDistance ?? 0) <= 0,
      onMoveShouldSetPanResponder: (_, state) => {
        if (live.current.disabled) return false
        const distance = live.current.nativeActivationDistance ?? 0
        return distance <= 0 || Math.abs(live.current.axis === 'x' ? state.dx : state.dy) > distance
      },
      onPanResponderGrant: (_, state) => {
        axis = live.current.axis
        sign = axis === 'x' && I18nManager.isRTL ? -1 : 1
        if (session.start({ x: state.x0, y: state.y0 })) setDragging(true)
      },
      onPanResponderMove: (_, state) => session.move(delta(state.dx, state.dy), sample(state)),
      onPanResponderRelease: (_, state) => {
        session.end(delta(state.dx, state.dy), sample(state))
        setDragging(false)
      },
      onPanResponderTerminate: () => {
        session.cancel()
        setDragging(false)
      },
      onPanResponderTerminationRequest: () => true,
    })
  }, [session])
  useEffect(() => {
    if (options.disabled) {
      session.cancel()
      setDragging(false)
    }
  }, [options.disabled, session])
  useEffect(() => () => session.cancel(), [session])
  return { dragging, handlers: responder.panHandlers }
}
