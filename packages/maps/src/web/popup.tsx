import type { Marker as MapLibreMarker } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { PopupProps } from '../types.js'
import { useMapContext } from './context.js'

/**
 * The app's content at `lngLat`, kept there as the map moves. It is placed
 * with a maplibre-gl `Marker` rather than a `Popup`, whose frame, tip and
 * close button the Native half has no counterpart for: the app draws the
 * box on both platforms.
 */
export function Popup({ lngLat, anchor = 'bottom', offset, children }: PopupProps) {
  const { map, maplibre } = useMapContext('Popup')
  const element = useMemo(() => {
    const created = document.createElement('div')
    created.className = 'hozo-popup'
    return created
  }, [])
  const [placed, setPlaced] = useState<MapLibreMarker | null>(null)
  // Read at creation; later changes go through `setLngLat` and `setOffset`.
  const current = useRef({ lngLat, offset })
  current.current = { lngLat, offset }

  // maplibre-gl fixes the anchor at creation, so a new anchor is a new one.
  useEffect(() => {
    const created = new maplibre.Marker({ element, anchor, offset: current.current.offset })
      .setLngLat(current.current.lngLat)
      .addTo(map)
    setPlaced(created)
    return () => {
      created.remove()
    }
  }, [map, maplibre, element, anchor])

  // A press inside is the content's own, not the map's under it, as on
  // Native, where the content sits over the map and takes the touch.
  useEffect(() => {
    const stop = (event: MouseEvent) => event.stopPropagation()
    element.addEventListener('click', stop)
    element.addEventListener('contextmenu', stop)
    return () => {
      element.removeEventListener('click', stop)
      element.removeEventListener('contextmenu', stop)
    }
  }, [element])

  const [longitude, latitude] = lngLat
  useEffect(() => {
    placed?.setLngLat([longitude, latitude])
  }, [placed, longitude, latitude])

  const [dx, dy] = offset ?? [0, 0]
  useEffect(() => {
    placed?.setOffset([dx, dy])
  }, [placed, dx, dy])

  return createPortal(children, element)
}
