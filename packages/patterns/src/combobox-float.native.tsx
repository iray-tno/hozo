/**
 * The layer a Native Combobox's list floats in, over the page.
 *
 * Only where the application has a `PortalProvider`: without one a `Portal`
 * draws in place, and there the field that follows would cover the list and
 * take its touches. The list then stays in the flow, as it was.
 */

import { Portal, useHasPortalHost } from '@hozo/behaviors/native'
import {
  type ComponentRef,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { AccessibilityInfo, BackHandler, Keyboard, View } from 'react-native'
import { type ListPlace, placeList, samePlace } from './combobox-place.ts'
import { keyboardTop } from './keyboard-room.native.ts'

interface Measurable {
  measureInWindow(callback: (x: number, y: number, width: number, height: number) => void): void
}

/**
 * Whether to float. Not for a screen reader: it reads in the order of the tree,
 * and the layer is at its end, a page away from the field.
 */
export function useFloats(): boolean {
  const hosted = useHasPortalHost()
  const [reader, setReader] = useState(false)
  useEffect(() => {
    if (!hosted) return
    let current = true
    AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (current) setReader(on)
    })
    const changes = AccessibilityInfo.addEventListener('screenReaderChanged', setReader)
    return () => {
      current = false
      changes.remove()
    }
  }, [hosted])
  return hosted && !reader
}

interface Props {
  field: RefObject<Measurable | null>
  onClose: () => void
  children: ReactNode
}

export function FloatingList(props: Props) {
  return (
    <Portal>
      <Layer {...props} />
    </Portal>
  )
}

function Layer({ field, onClose, children }: Props) {
  const layer = useRef<ComponentRef<typeof View>>(null)
  const height = useRef<number | null>(null)
  const current = useRef<ListPlace | null>(null)
  const [place, setPlace] = useState<ListPlace | null>(null)

  useEffect(() => {
    let frame = 0
    let stopped = false
    // Nothing says that a page has scrolled, or that it has moved for the
    // keyboard. So the field is asked where it is for as long as the list is
    // open, and React hears of it only when that has changed.
    const follow = () => {
      layer.current?.measureInWindow((x, y, width, layerHeight) => {
        field.current?.measureInWindow((fieldX, fieldY, fieldWidth, fieldHeight) => {
          if (stopped || height.current === null) return
          const next = placeList({
            field: { x: fieldX, y: fieldY, width: fieldWidth, height: fieldHeight },
            layer: { x, y, width, height: layerHeight },
            floor: keyboardTop(Keyboard.metrics(), width),
            height: height.current,
            above: current.current?.above ?? false,
          })
          if (samePlace(current.current, next)) return
          current.current = next
          setPlace(next)
        })
      })
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
    }
  }, [field])

  // Android's back button takes the keyboard away first. The next press would
  // leave the page with the list still over it.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose()
      return true
    })
    return () => back.remove()
  }, [onClose])

  const { left = 0, width, top, bottom, maxHeight, hidden = true } = place ?? {}
  return (
    <View
      ref={layer}
      // Android drops a view that draws nothing, and then it has no measure.
      collapsable={false}
      pointerEvents="box-none"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    >
      <View
        pointerEvents={hidden ? 'none' : 'box-none'}
        onLayout={(event) => {
          height.current = event.nativeEvent.layout.height
        }}
        style={{
          position: 'absolute',
          left,
          width,
          top,
          bottom,
          maxHeight,
          opacity: hidden ? 0 : 1,
        }}
      >
        {children}
      </View>
    </View>
  )
}
