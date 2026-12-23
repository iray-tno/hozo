import { type HozoDataProps, hozoDataProps } from './data-props.ts'

/** The documented DOM metadata channel; never forward arbitrary leftover props. */
export type ButtonDataProps = HozoDataProps

export const buttonDataProps: (props: ButtonDataProps) => ButtonDataProps = hozoDataProps

/**
 * What a wrapper hands a Button to make it a trigger, by platform.
 *
 * `Tooltip` clones its child with a ref to position against, the handlers
 * that open it, and -- on the Web -- `aria-describedby` naming the bubble.
 * A Button that dropped them was a trigger nothing could hear (#1137).
 * `Toolbar` hands its items a roving `tabIndex` on the Web, and a Button
 * that dropped it left every item a tab stop of its own.
 * A sortable list's drag handle spreads dnd-kit's `attributes` and
 * `listeners` onto it, and a list of selectable rows marks the open one
 * with `aria-current` (#2501): a handle that dropped them announced as a
 * plain button and never started a pointer drag.
 * A button inside a field keeps the focus where it is by refusing the
 * `mousedown` that would take it (#2931); dropped, a press on "Show password"
 * left the field and closed a phone's keyboard.
 * Still a list rather than "every leftover prop": the rule above stands,
 * and these are the ones a known wrapper writes.
 */
export const BUTTON_TRIGGER_PROPS_WEB = [
  'ref',
  'onFocus',
  'onBlur',
  'onKeyDown',
  'onPointerEnter',
  'onPointerLeave',
  'aria-describedby',
  'tabIndex',
  'onPointerDown',
  'onMouseDown',
  'aria-roledescription',
  'aria-pressed',
  'aria-current',
] as const

export const BUTTON_TRIGGER_PROPS_NATIVE = [
  'ref',
  'onFocus',
  'onBlur',
  'onHoverIn',
  'onHoverOut',
  'onLongPress',
] as const

export function buttonTriggerProps(
  props: Record<string, unknown>,
  names: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const name of names) {
    if (Object.hasOwn(props, name)) out[name] = props[name]
  }
  return out
}
