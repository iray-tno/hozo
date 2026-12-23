/**
 * A field with something inside its border (#2930): a unit, an icon, a button.
 *
 * The group draws what `Input` draws alone -- the border, the focus ring, the
 * error and the disabled look -- and an `Input` inside it draws none of them.
 * The state comes from the field, so `aria-invalid` from a `Field` still goes
 * to the control and nowhere else.
 *
 * `InputGroupStart` and `InputGroupEnd` are the box's two ends in reading
 * order, so they swap sides in a right-to-left layout with nothing said.
 *
 * Text in an end is not part of the field's name or description. Where it
 * carries meaning ("https://", "kg"), say it in the `Field`'s description.
 */

import { cx, View } from '@hozo/core'
import { InputGroup as InputGroupForm, type InputGroupState } from '@hozo/form'
import type { ReactNode } from 'react'

export interface HozoInputGroupProps {
  /** One `Input`, and an `InputGroupStart` or `InputGroupEnd` beside it. */
  children: ReactNode
  /** Added to the box: its width, its margin. */
  className?: string
  testID?: string
}

export interface HozoInputGroupEndProps {
  children: ReactNode
  className?: string
}

const box = 'flex w-full flex-row items-center rounded-hozo-control border'
const usable = 'bg-hozo-surface'
const unusable = 'bg-hozo-surface-raised'
const plain = 'border-hozo-border-strong'
const wrong = 'border-hozo-danger'
const ring = 'outline-2 outline-offset-2 outline-hozo-focus'

/** Not re-exported from the package; exported so the look can be tested. */
export function inputGroupLook(state: InputGroupState, className?: string): string {
  return cx(
    box,
    state.disabled ? unusable : usable,
    state.invalid ? wrong : plain,
    state.focused && ring,
    className,
  )
}

export function HozoInputGroup({ children, className, testID }: HozoInputGroupProps) {
  return (
    <InputGroupForm testID={testID} className={(state) => inputGroupLook(state, className)}>
      {children}
    </InputGroupForm>
  )
}

export function HozoInputGroupStart({ children, className }: HozoInputGroupEndProps) {
  return (
    <View className={cx('flex flex-row items-center gap-1 py-1 ps-3', className)}>{children}</View>
  )
}

export function HozoInputGroupEnd({ children, className }: HozoInputGroupEndProps) {
  return (
    <View className={cx('flex flex-row items-center gap-1 py-1 pe-1', className)}>{children}</View>
  )
}

export {
  HozoInputGroup as InputGroup,
  HozoInputGroupEnd as InputGroupEnd,
  type HozoInputGroupEndProps as InputGroupEndProps,
  type HozoInputGroupProps as InputGroupProps,
  HozoInputGroupStart as InputGroupStart,
}
