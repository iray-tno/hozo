// The list a screen reader can walk (RFC 022 §5). A map is drawn on a GPU
// surface, so what is on it reaches assistive technology only through this:
// each labelled `Marker`, and each labelled feature of a pressable
// `GeoJSONSource`, adds an entry, and `Map` renders the entries as a list.
// On Android the binding's markers are not in the accessibility tree at all
// (docs/measurements/maps-android.md), so there the list is the only way to
// reach one.

import type { Feature, GeoJSON, Geometry, Position } from 'geojson'
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { LngLat, PixelPoint, PressEventWithFeatures } from './types.js'

export type AccessibleEntry = {
  key: string
  label: string
  /** What a press does. Without it the entry is read, not activated. */
  activate?: () => void
}

export type AccessibleEntriesRegistry = {
  /** Replaces the entries of `group`; `null` removes them. */
  set(group: string, entries: AccessibleEntry[] | null): void
  /** Where a coordinate is on screen, for the press an entry stands for. */
  project(lngLat: LngLat): Promise<PixelPoint>
}

export const AccessibleEntriesContext = createContext<AccessibleEntriesRegistry | null>(null)

/**
 * The entries registered under a `Map`, in the order their groups first
 * registered, and the registry to provide to its children.
 */
export function useAccessibleEntries(
  project: (lngLat: LngLat) => Promise<PixelPoint>,
): [AccessibleEntry[], AccessibleEntriesRegistry] {
  const [groups, setGroups] = useState<ReadonlyMap<string, AccessibleEntry[]>>(() => new Map())
  const latestProject = useRef(project)
  latestProject.current = project
  const registry = useMemo<AccessibleEntriesRegistry>(
    () => ({
      set(group, entries) {
        setGroups((previous) => {
          if (entries === null && !previous.has(group)) return previous
          const next = new Map(previous)
          if (entries === null) next.delete(group)
          else next.set(group, entries)
          return next
        })
      },
      project: (lngLat) => latestProject.current(lngLat),
    }),
    [],
  )
  const entries = useMemo(() => [...groups.values()].flat(), [groups])
  return [entries, registry]
}

/**
 * Registers `entries` under `group` while mounted. Entries are compared by
 * key, label and whether they activate, so a new `activate` closure each
 * render does not re-register; activating calls the latest one.
 */
export function useAccessibleGroup(group: string, entries: AccessibleEntry[]) {
  const registry = useContext(AccessibleEntriesContext)
  const latest = useRef(entries)
  latest.current = entries
  const signature = JSON.stringify(
    entries.map((entry) => [entry.key, entry.label, !!entry.activate]),
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: `signature` stands for the entries.
  useEffect(() => {
    if (!registry) return
    const current = latest.current.map(({ key, label, activate }) => ({
      key,
      label,
      activate: activate && (() => latest.current.find((entry) => entry.key === key)?.activate?.()),
    }))
    registry.set(group, current.length > 0 ? current : null)
  }, [registry, group, signature])
  useEffect(() => () => registry?.set(group, null), [registry, group])
}

function positionsOf(geometry: Geometry | null): Position[] {
  if (!geometry) return []
  switch (geometry.type) {
    case 'Point':
      return [geometry.coordinates]
    case 'MultiPoint':
    case 'LineString':
      return geometry.coordinates
    case 'MultiLineString':
    case 'Polygon':
      return geometry.coordinates.flat()
    case 'MultiPolygon':
      return geometry.coordinates.flat(2)
    case 'GeometryCollection':
      return geometry.geometries.flatMap(positionsOf)
  }
}

/**
 * Where a press on a feature from the list is said to land: a point
 * feature's own coordinate, otherwise the middle of its bounding box.
 */
export function representativeLngLat(geometry: Geometry | null): LngLat | undefined {
  const positions = positionsOf(geometry).filter(
    (position): position is [number, number, ...number[]] =>
      typeof position[0] === 'number' && typeof position[1] === 'number',
  )
  const first = positions[0]
  if (!first) return undefined
  if (geometry?.type === 'Point') return [first[0], first[1]]
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [longitude, latitude] of positions) {
    west = Math.min(west, longitude)
    east = Math.max(east, longitude)
    south = Math.min(south, latitude)
    north = Math.max(north, latitude)
  }
  return [(west + east) / 2, (south + north) / 2]
}

function featuresOf(data: string | GeoJSON): Feature[] {
  if (typeof data === 'string') return []
  if (data.type === 'FeatureCollection') return data.features
  if (data.type === 'Feature') return [data]
  return []
}

/**
 * One entry per feature of `data` that `featureLabel` names. Activating one
 * calls `onPress` as a press on that feature would. A `data` URL has no
 * features to list until the app holds them itself.
 */
export function useFeatureEntries(
  sourceId: string,
  data: string | GeoJSON,
  featureLabel: ((feature: Feature) => string | null | undefined) | undefined,
  onPress: ((event: PressEventWithFeatures) => void) | undefined,
) {
  const registry = useContext(AccessibleEntriesContext)
  const entries: AccessibleEntry[] = []
  if (featureLabel) {
    featuresOf(data).forEach((feature, index) => {
      const label = featureLabel(feature)
      const lngLat = representativeLngLat(feature.geometry)
      if (!label || !lngLat) return
      entries.push({
        key: `${sourceId}:${feature.id ?? index}`,
        label,
        activate:
          onPress &&
          (() => {
            const press = (point: PixelPoint) => onPress({ lngLat, point, features: [feature] })
            registry?.project(lngLat).then(press, () => press([Number.NaN, Number.NaN]))
          }),
      })
    })
  }
  useAccessibleGroup(`source:${sourceId}`, entries)
}
