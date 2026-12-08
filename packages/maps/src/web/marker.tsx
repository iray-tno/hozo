import type { Marker as MapLibreMarker } from 'maplibre-gl'
import { type ReactElement, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAccessibleGroup } from '../accessible-entries.js'
import type { MarkerProps } from '../types.js'
import { useMapContext } from './context.js'
import { useStableId } from './sources.js'

/**
 * A React element placed at `lngLat`, kept there as the map moves. The
 * element is ordinary DOM, so it stays reachable by keyboard and screen
 * reader on its own terms.
 */
export function Marker({
  id: given,
  lngLat,
  anchor = 'center',
  offset,
  onPress,
  accessibilityLabel,
  children,
}: MarkerProps & { children: ReactElement }) {
  const { map, maplibre } = useMapContext('Marker')
  const id = useStableId('marker', given)
  const element = useMemo(() => document.createElement('div'), [])
  const [marker, setMarker] = useState<MapLibreMarker | null>(null)
  const latest = useRef(onPress)
  latest.current = onPress
  // Read at creation; later changes go through `setLngLat` and `setOffset`.
  const current = useRef({ lngLat, offset })
  current.current = { lngLat, offset }

  // maplibre-gl fixes the anchor when a marker is created, so a new anchor
  // is a new marker around the same element.
  useEffect(() => {
    const created = new maplibre.Marker({ element, anchor, offset: current.current.offset })
      .setLngLat(current.current.lngLat)
      .addTo(map)
    setMarker(created)
    return () => {
      created.remove()
    }
  }, [map, maplibre, element, anchor])

  useEffect(() => {
    const press = (event: MouseEvent) => {
      // The marker's own press, not the map's under it.
      event.stopPropagation()
      const position = marker?.getLngLat() ?? { lng: lngLat[0], lat: lngLat[1] }
      latest.current?.({ id, lngLat: [position.lng, position.lat] })
    }
    element.addEventListener('click', press)
    return () => element.removeEventListener('click', press)
  }, [element, id, marker, lngLat])

  const [longitude, latitude] = lngLat
  useEffect(() => {
    marker?.setLngLat([longitude, latitude])
  }, [marker, longitude, latitude])

  const [dx, dy] = offset ?? [0, 0]
  useEffect(() => {
    marker?.setOffset([dx, dy])
  }, [marker, dx, dy])

  useAccessibleGroup(
    `marker:${id}`,
    accessibilityLabel
      ? [
          {
            key: `marker:${id}`,
            label: accessibilityLabel,
            activate: onPress && (() => onPress({ id, lngLat })),
          },
        ]
      : [],
  )

  return createPortal(children, element)
}
