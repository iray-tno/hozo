import { type ComponentRef, type RefObject, useLayoutEffect, useRef } from 'react'
import type { View } from 'react-native'

type Host = ComponentRef<typeof View>
type Binder = (
  host: Host,
  alt: boolean,
  dispatch: (up: boolean) => void,
) => undefined | (() => void)
let bind: Binder | undefined

/** Register once before mounting. Without the optional adapter RN owns all keys. */
export function setFocusedArrowBinder(provider: Binder | undefined) {
  bind = provider
}

/** Keep the binding while a keyed handle changes position, but use its latest action. */
export function useFocusedArrows(
  host: RefObject<Host | null>,
  alt: boolean,
  disabled: boolean,
  action: (up: boolean) => void,
) {
  const live = useRef(action)
  useLayoutEffect(() => {
    live.current = action
  }, [action])
  useLayoutEffect(() => {
    if (disabled || !host.current || !bind) return
    return bind(host.current, alt, (up) => live.current(up))
  }, [host, alt, disabled])
}
