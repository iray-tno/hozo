// `Popup` on Native: the app's content drawn over the map, at the point the
// map projects `lngLat` to, and moved whenever the camera moves.
//
// The binding's own `Callout` lives inside a `ViewAnnotation`, which Android
// draws as a bitmap, and its `Marker` views are laid out at 0×0, so neither
// takes a touch or reaches TalkBack there. Views drawn over the map do both.
// The cost is that the content follows the camera one projection behind,
// rather than moving with the map's own frame.
//
// The views cannot be children of the binding's map, which takes its
// children for map content, so `Popup` hands its props to a store, and the
// `PopupHost` beside the map draws them. The host reads the store itself,
// so a popup's change redraws the host and not the map around it.

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { View } from 'react-native'
import type { Anchor, LngLat, PixelPoint, PopupProps } from '../types.js'

export type PopupStore = {
  set(key: string, popup: PopupProps | null): void
  /** The map has loaded: until then the binding has nothing to project with. */
  loaded(): void
  /** The camera moved: project again. */
  moved(): void
  /** The map's box changed size: project again once the map has too. */
  resized(): void
  subscribe(listener: () => void): () => void
  popups(): readonly (readonly [string, PopupProps])[]
  /** 0 until the map has loaded, then a count of camera moves. */
  camera(): number
  any(): boolean
}

export function createPopupStore(): PopupStore {
  const current = new Map<string, PopupProps>()
  let popups: (readonly [string, PopupProps])[] = []
  let camera = 0
  const listeners = new Set<() => void>()
  const emit = () => {
    for (const listener of listeners) listener()
  }
  return {
    set(key, popup) {
      if (popup) current.set(key, popup)
      else current.delete(key)
      popups = [...current]
      emit()
    },
    loaded() {
      camera += 1
      emit()
    },
    moved() {
      if (camera === 0) return
      camera += 1
      emit()
    },
    resized() {
      // React Native reports the new box before the native map has taken
      // it, and the map sends no event of its own for a resize: projected
      // at once, a popup landed half the change away on an emulator.
      this.moved()
      requestAnimationFrame(() => this.moved())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    popups: () => popups,
    camera: () => camera,
    any: () => popups.length > 0,
  }
}

export const PopupContext = createContext<PopupStore | null>(null)

export function Popup(props: PopupProps) {
  const store = useContext(PopupContext)
  if (!store) throw new Error('@hozo/maps: a Popup goes inside a Map.')
  const key = useId()
  // Every render hands over the latest content; removal is only on unmount,
  // so the host never sees the popup leave and return between renders.
  useEffect(() => {
    store.set(key, props)
  })
  useEffect(() => () => store.set(key, null), [store, key])
  return null
}

export function PopupHost({
  store,
  project,
}: {
  store: PopupStore
  project: (lngLat: LngLat) => Promise<PixelPoint>
}) {
  const popups = useSyncExternalStore(store.subscribe, store.popups)
  const camera = useSyncExternalStore(store.subscribe, store.camera)
  return popups.map(([key, popup]) => (
    <PlacedPopup key={key} {...popup} camera={camera} project={project} />
  ))
}

/** The top-left corner that puts the content's `anchor` at `point`. */
export function anchorAt(
  anchor: Anchor,
  [x, y]: PixelPoint,
  [width, height]: readonly [number, number],
): PixelPoint {
  const left = anchor.endsWith('left') ? x : anchor.endsWith('right') ? x - width : x - width / 2
  const top = anchor.startsWith('top')
    ? y
    : anchor.startsWith('bottom')
      ? y - height
      : y - height / 2
  return [left, top]
}

function PlacedPopup({
  lngLat: [longitude, latitude],
  anchor = 'bottom',
  offset,
  children,
  camera,
  project,
}: PopupProps & {
  camera: number
  project: (lngLat: LngLat) => Promise<PixelPoint>
}): ReactNode {
  const [point, setPoint] = useState<PixelPoint>()
  const [size, setSize] = useState<readonly [number, number]>()

  // The projections asked for this place. An answer may arrive after the
  // camera has moved again, and is still nearer than where the popup was:
  // waiting for one that arrives in time would hold the popup still for as
  // long as answers take longer than the gap between camera events. Only an
  // answer older than the one shown, or for a place left since, is dropped.
  const answers = useRef({ longitude, latitude, asked: 0, shown: 0 })
  useEffect(() => {
    // On Android the binding's `project` throws natively, outside the
    // promise, when called before the map has loaded.
    if (camera === 0) return
    if (answers.current.longitude !== longitude || answers.current.latitude !== latitude) {
      answers.current = { longitude, latitude, asked: 0, shown: 0 }
    }
    const place = answers.current
    place.asked += 1
    const order = place.asked
    project([longitude, latitude]).then(
      (projected) => {
        if (place !== answers.current || order < place.shown) return
        place.shown = order
        setPoint(projected)
      },
      () => {},
    )
  }, [project, longitude, latitude, camera])

  const [dx, dy] = offset ?? [0, 0]
  const [left, top] = point && size ? anchorAt(anchor, point, size) : [0, 0]
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => {
        if (size?.[0] !== layout.width || size?.[1] !== layout.height) {
          setSize([layout.width, layout.height])
        }
      }}
      // Kept out of sight until both the point and the size are known, so it
      // never shows at the map's corner first.
      style={{
        position: 'absolute',
        left: left + dx,
        top: top + dy,
        opacity: point && size ? 1 : 0,
      }}
    >
      {children}
    </View>
  )
}
