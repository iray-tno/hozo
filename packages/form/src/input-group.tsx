/**
 * A field and what sits inside its border with it, on the Web (#2930).
 *
 * The box is not a control and has no role: a reader meets the field and the
 * buttons, and a press on anything else in the box is a press on the field.
 */

import type { MouseEvent, ReactNode } from 'react'
import {
  HozoInputGroupContext,
  type HozoInputGroupState,
  useInputGroup,
} from './input-group-context.ts'

export interface HozoInputGroupProps {
  /** One field, and an `InputGroupStart` or `InputGroupEnd` beside it. */
  children: ReactNode
  /**
   * The box's classes. `disabled:`, `data-[hozo-invalid]:` and
   * `data-[hozo-focused]:` apply while the field is in that state. A function
   * gets the state and returns the classes.
   */
  className?: string | ((state: HozoInputGroupState) => string)
  testID?: string
}

/** What answers a press itself, so the press is not the field's. */
const OWN_PRESS =
  'a[href], button, input, select, textarea, label, summary, [contenteditable], [tabindex], [role="button"]'

export function HozoInputGroup({ children, className, testID }: HozoInputGroupProps) {
  const { state, context, focusField } = useInputGroup()
  const onMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0) return
    const own = (event.target as Element).closest(OWN_PRESS)
    if (own && own !== event.currentTarget && event.currentTarget.contains(own)) return
    // The default moves focus to the body, which would blur a focused field.
    event.preventDefault()
    if (!state.disabled) focusField()
  }
  return (
    <HozoInputGroupContext.Provider value={context}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a pointer's shortcut to the field, which a keyboard and a reader reach directly */}
      <div
        className={typeof className === 'function' ? className(state) : className}
        data-hozo-focused={state.focused ? '' : undefined}
        data-hozo-invalid={state.invalid ? '' : undefined}
        data-hozo-disabled={state.disabled ? '' : undefined}
        data-testid={testID}
        onMouseDown={onMouseDown}
      >
        {children}
      </div>
    </HozoInputGroupContext.Provider>
  )
}

export {
  HozoInputGroup as InputGroup,
  type HozoInputGroupProps as InputGroupProps,
  type HozoInputGroupState,
  type HozoInputGroupState as InputGroupState,
}
