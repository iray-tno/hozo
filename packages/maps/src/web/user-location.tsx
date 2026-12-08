import type { Feature, Point } from 'geojson'
import { useEffect, useRef, useState } from 'react'
import { useAccessibleGroup } from '../accessible-entries.js'
import type { LngLat, UserLocationProps, UserPosition } from '../types.js'
import { Layer } from './layer.js'
import { GeoJSONSource } from './sources.js'

const EARTH_RADIUS = 6371008.8
const EQUATOR = 2 * Math.PI * 6378137

function metresBetween([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const toRadians = Math.PI / 180
  const dLat = (lat2 - lat1) * toRadians
  const dLng = (lng2 - lng1) * toRadians
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRadians) * Math.cos(lat2 * toRadians) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(a))
}

/**
 * A circle `metres` across on the ground, in pixels at every zoom:
 * maplibre-gl's world is 512 pixels wide at zoom 0, doubling each level.
 */
function groundRadius(metres: number, latitude: number) {
  const atZoomZero = (metres * 512) / (EQUATOR * Math.cos((latitude * Math.PI) / 180))
  return ['interpolate', ['exponential', 2], ['zoom'], 0, atZoomZero, 24, atZoomZero * 2 ** 24]
}

/**
 * The device's position from `navigator.geolocation`, drawn as a dot, with
 * the accuracy circle the binding draws on Native.
 */
export function UserLocation({
  accuracy = false,
  minDisplacement,
  onUpdate,
  onPress,
  accessibilityLabel,
}: UserLocationProps) {
  const [position, setPosition] = useState<UserPosition>()
  const latest = useRef({ onUpdate, minDisplacement })
  latest.current = { onUpdate, minDisplacement }

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    let last: UserPosition | undefined
    const watch = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        const next: UserPosition = {
          lngLat: [coords.longitude, coords.latitude],
          accuracy: coords.accuracy,
          heading: coords.heading ?? undefined,
          timestamp,
        }
        const least = latest.current.minDisplacement
        if (last && least && metresBetween(last.lngLat, next.lngLat) < least) return
        last = next
        setPosition(next)
        latest.current.onUpdate?.(next)
      },
      // A refusal or a timeout draws nothing; asking is the app's.
      () => {},
      { enableHighAccuracy: true },
    )
    return () => navigator.geolocation.clearWatch(watch)
  }, [])

  useAccessibleGroup(
    'user-location',
    accessibilityLabel && position
      ? [{ key: 'user-location', label: accessibilityLabel, activate: onPress }]
      : [],
  )

  if (!position) return null
  const point: Feature<Point> = {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: position.lngLat },
    properties: {},
  }
  return (
    <GeoJSONSource id="hozo-user-location" data={point} onPress={onPress && (() => onPress())}>
      {accuracy && position.accuracy ? (
        <Layer
          id="hozo-user-location-accuracy"
          type="circle"
          paint={{
            'circle-radius': groundRadius(position.accuracy, position.lngLat[1]) as never,
            'circle-color': '#1d4ed8',
            'circle-opacity': 0.15,
            'circle-stroke-color': '#1d4ed8',
            'circle-stroke-opacity': 0.4,
            'circle-stroke-width': 1,
          }}
        />
      ) : null}
      <Layer
        id="hozo-user-location-dot"
        type="circle"
        paint={{
          'circle-radius': 6,
          'circle-color': '#1d4ed8',
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        }}
      />
    </GeoJSONSource>
  )
}
