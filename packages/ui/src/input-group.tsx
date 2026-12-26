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
import { InputGroup as InputGroupForm } from '@hozo/form'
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

const box =
  'flex w-full flex-row items-center rounded-hozo-control border border-hozo-border-strong bg-hozo-surface disabled:bg-hozo-surface-raised data-[hozo-invalid]:border-hozo-danger data-[hozo-focused]:outline-2 data-[hozo-focused]:outline-offset-2 data-[hozo-focused]:outline-hozo-focus'

/**
 * Not exported from the package. `tall` is for `SearchInput`, whose box is as
 * high without its button as with it. As a class of its own on `InputGroup` it
 * would arrive there as the caller's, and a height of the caller's would win or
 * lose by its name (#3090).
 */
export function InputGroupBox({
  tall,
  children,
  className,
  testID,
}: HozoInputGroupProps & { tall?: boolean }) {
  return (
    <InputGroupForm testID={testID} className={cx(box, tall && 'min-h-12', className)}>
      {children}
    </InputGroupForm>
  )
}

export function HozoInputGroup(props: HozoInputGroupProps) {
  return <InputGroupBox {...props} />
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
