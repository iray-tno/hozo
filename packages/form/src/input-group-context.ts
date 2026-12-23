/**
 * What a field tells the group it sits in (#2930).
 *
 * The group draws the border, so it has to know what the field knows: whether
 * it has focus, whether it is wrong and whether it can be used. The field
 * reports rather than the group taking `invalid` and `disabled` props, because
 * a `Field` hands those to the control, and a second copy on the group could
 * disagree with the first.
 *
 * Focus is the field's alone, not `focus-within`: a button in the group has a
 * ring of its own, and the group's around it would be a second one.
 */

import {
  createContext,
  type Ref,
  type RefObject,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

export interface HozoInputGroupState {
  focused: boolean
  invalid: boolean
  disabled: boolean
}

interface Focusable {
  focus(): void
}

interface InputGroupContext {
  field: RefObject<Focusable | null>
  report: (next: Partial<HozoInputGroupState>) => void
}

export const HozoInputGroupContext = createContext<InputGroupContext | null>(null)

const RESTING: HozoInputGroupState = { focused: false, invalid: false, disabled: false }

/** The group's side: the state to draw, and the field to focus. */
export function useInputGroup() {
  const field = useRef<Focusable | null>(null)
  const [state, setState] = useState(RESTING)
  const report = useCallback((next: Partial<HozoInputGroupState>) => {
    setState((last) => {
      const merged = { ...last, ...next }
      return merged.focused === last.focused &&
        merged.invalid === last.invalid &&
        merged.disabled === last.disabled
        ? last
        : merged
    })
  }, [])
  const context = useMemo(() => ({ field, report }), [report])
  return { state, context, focusField: () => field.current?.focus() }
}

export interface InputGroupFieldOptions<T, E> {
  ref: Ref<T> | undefined
  invalid: boolean
  disabled: boolean
  onFocus: ((event: E) => void) | undefined
  onBlur: ((event: E) => void) | undefined
}

/**
 * The field's side. `inGroup` is false outside a group, and then the ref and
 * the handlers come back as they were given.
 *
 * `T` is not held to `Focusable`. A field's ref is typed as an HTML element,
 * and in a React Native project without the DOM library that type is empty.
 * `@hozo/ui` ships as source, so the constraint would be that project's error.
 */
export function useInputGroupField<T, E>({
  ref,
  invalid,
  disabled,
  onFocus,
  onBlur,
}: InputGroupFieldOptions<T, E>) {
  const group = useContext(HozoInputGroupContext)

  useLayoutEffect(() => {
    // A field that is disabled while it has focus may never be told it blurred.
    group?.report(disabled ? { invalid, disabled, focused: false } : { invalid, disabled })
  }, [group, invalid, disabled])
  useLayoutEffect(() => {
    if (group) return () => group.report(RESTING)
  }, [group])

  const joined = useCallback(
    (node: T | null) => {
      if (group) group.field.current = node as Focusable | null
      if (typeof ref === 'function') {
        const cleanup = ref(node)
        if (typeof cleanup === 'function') {
          return () => {
            if (group) group.field.current = null
            cleanup()
          }
        }
      } else if (ref) ref.current = node
      return undefined
    },
    [group, ref],
  )

  if (!group) return { inGroup: false, ref, onFocus, onBlur }
  return {
    inGroup: true,
    ref: joined,
    onFocus: (event: E) => {
      group.report({ focused: true })
      onFocus?.(event)
    },
    onBlur: (event: E) => {
      group.report({ focused: false })
      onBlur?.(event)
    },
  }
}
