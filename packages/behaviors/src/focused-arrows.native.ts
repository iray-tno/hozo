import { type ComponentRef, type RefObject, useLayoutEffect, useRef } from 'react'
import type { View } from 'react-native'

type Host = ComponentRef<typeof View>
type Action = (up: boolean, restore: () => void) => void
type Binder = (host: Host, alt: boolean, dispatch: Action) => undefined | (() => void)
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
  action: Action,
) {
  const live = useRef(action)
  useLayoutEffect(() => {
    live.current = action
  }, [action])
  useLayoutEffect(() => {
    if (disabled || !host.current || !bind) return
    return bind(host.current, alt, (up, restore) => live.current(up, restore))
  }, [host, alt, disabled])
}
