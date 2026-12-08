import type { Map as MapLibreMap } from 'maplibre-gl'
import { type Ref, useEffect, useImperativeHandle, useRef } from 'react'
import type { CameraProps, CameraRef, CameraStop, ViewPadding } from '../types.js'
import { useMapContext } from './context.js'
import { ANIMATED } from './map.web.js'

function paddingOf(padding: ViewPadding | undefined) {
  if (!padding) return undefined
  return {
    top: padding.top ?? 0,
    right: padding.right ?? 0,
    bottom: padding.bottom ?? 0,
    left: padding.left ?? 0,
  }
}

/** Moves the map to `stop`, the way the Native camera does for the same stop. */
export function moveTo(map: MapLibreMap, stop: CameraStop): Promise<void> {
  const { duration = 0, easing, padding, center, bounds, zoom, bearing, pitch } = stop
  const animated = duration > 0 && easing !== undefined
  const options = {
    zoom,
    bearing,
    pitch,
    padding: paddingOf(padding),
    duration: animated ? duration : 0,
    ...(easing === 'linear' ? { easing: (t: number) => t } : {}),
  }
  return new Promise((resolve) => {
    map.once('moveend', () => resolve())
    const data = { [ANIMATED]: animated }
    if (bounds) {
      map.fitBounds(bounds, { ...options, linear: easing !== 'fly' }, data)
    } else if (easing === 'fly' && animated) {
      map.flyTo({ ...options, center }, data)
    } else if (animated) {
      map.easeTo({ ...options, center }, data)
    } else {
      map.jumpTo({ zoom, bearing, pitch, padding: options.padding, center }, data)
    }
    // A stop equal to the current view fires no `moveend`.
    if (!map.isMoving()) resolve()
  })
}

/**
 * The map's viewpoint. `initialViewState` applies once; `center`, `zoom`,
 * `bounds` and the rest are followed whenever they change, animated by
 * `duration` and `easing`.
 */
export function Camera({
  initialViewState,
  minZoom,
  maxZoom,
  maxBounds,
  ref,
  ...stop
}: CameraProps & { ref?: Ref<CameraRef> }) {
  const { map } = useMapContext('Camera')
  const initial = useRef(initialViewState)

  useEffect(() => {
    if (initial.current) {
      void moveTo(map, { ...initial.current, duration: 0 } as CameraStop)
    }
  }, [map])

  useEffect(() => {
    map.setMinZoom(minZoom ?? null)
    map.setMaxZoom(maxZoom ?? null)
    map.setMaxBounds(maxBounds ?? null)
  }, [map, minZoom, maxZoom, maxBounds])

  const { center, bounds, zoom, bearing, pitch, padding, duration, easing } = stop
  const key = JSON.stringify([center, bounds, zoom, bearing, pitch, padding])
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the stop's values, so an equal stop in a new object does not move the map again.
  useEffect(() => {
    if (center === undefined && bounds === undefined && zoom === undefined) {
      if (bearing === undefined && pitch === undefined) return
    }
    void moveTo(map, {
      center,
      bounds,
      zoom,
      bearing,
      pitch,
      padding,
      duration,
      easing,
    } as CameraStop)
  }, [map, key])

  useImperativeHandle(ref, (): CameraRef => {
    const set = (value: CameraStop) => moveTo(map, value)
    return {
      setStop: set,
      jumpTo: ({ center, ...options }) =>
        void set({ ...options, center, duration: 0, easing: undefined }),
      easeTo: ({ center, duration = 500, easing = 'ease', ...options }) =>
        void set({ ...options, center, duration, easing }),
      flyTo: ({ center, duration = 2000, easing = 'fly', ...options }) =>
        void set({ ...options, center, duration, easing }),
      fitBounds: (bounds, { duration = 2000, easing = 'fly', ...options } = {}) =>
        void set({ ...options, bounds, duration, easing }),
      zoomTo: (zoom, { duration = 500, easing = 'ease', ...options } = {}) =>
        void set({ ...options, zoom, duration, easing }),
    }
  }, [map])

  return null
}
