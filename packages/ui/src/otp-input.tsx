/**
 * A code input with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is the pattern's: one real input under the cells, so a
 * reader finds one field and a code from a text message fills it at once.
 * This file draws a row of square cells on the 4px grid, and marks the one
 * the next character goes into through the pattern's state class lists,
 * which reach React Native as well.
 */

import { cx, OtpInput, type OtpInputProps } from '@hozo/core'

export type HozoOtpInputProps = OtpInputProps

const row = 'flex flex-row gap-2 rounded-hozo-control'
// `flex` because a cell is a `<span>` on the Web, where the centring does
// nothing on its own and the character sat in the top-left corner.
const cell =
  'flex size-11 items-center justify-center rounded-hozo-control border border-hozo-border-strong bg-hozo-surface text-lg font-medium text-hozo-text'
// `filledCellClassName` has no list here. It comes last, so a border in it
// takes the accent colour off the last cell once each has a character.
const active = 'border-2 border-hozo-accent'
const input =
  'rounded-hozo-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'

// Not named `HozoOtpInput` here: compiled output imports a runtime component
// under that name for the `<OtpInput>` below (#670).
function StyledOtpInput({
  className,
  cellClassName,
  activeCellClassName,
  inputClassName,
  ...rest
}: HozoOtpInputProps) {
  return (
    <OtpInput
      {...rest}
      className={cx(row, className)}
      cellClassName={cx(cell, cellClassName)}
      activeCellClassName={cx(active, activeCellClassName)}
      inputClassName={cx(input, inputClassName)}
    />
  )
}

export {
  type HozoOtpInputProps as OtpInputProps,
  StyledOtpInput as HozoOtpInput,
  StyledOtpInput as OtpInput,
}
