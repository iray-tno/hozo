/**
 * A stepper with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is the pattern's: each step's status from `activeStep`, said
 * in words, the steps buttons when they can be pressed. This file draws a
 * numbered circle per step -- outlined while upcoming, filled when current
 * or done, the danger colour on an error -- through the pattern's status
 * class lists, which reach React Native as well as the Web.
 */

import { cx, Stepper, type StepperProps } from '@hozo/core'

export type HozoStepperProps = StepperProps

const list = 'flex flex-col gap-3 text-sm text-hozo-text-body'
// `flex` on the step and the indicator because the Web elements are an
// `<li>`, a `<button>` and a `<span>`, where `gap-3`, `size-7` and the
// centring do nothing on their own; a Native View is flex already, so the
// lists looked right there and nowhere else.
const step = 'flex flex-row items-center gap-3 rounded-hozo-control'
const indicator =
  'flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-hozo-border-strong text-xs font-medium text-hozo-text-subtle'
const indicatorDone = 'border-hozo-accent bg-hozo-accent text-hozo-on-accent'
// Filled in a contrast theme, where the colours of the three are one. See
// `listbox.tsx` for the classes.
const indicatorCurrent =
  'border-hozo-accent text-hozo-accent-text web:forced-colors:forced-color-adjust-none web:forced-colors:border-[Highlight] web:forced-colors:bg-[Highlight] web:forced-colors:text-[HighlightText]'
const indicatorError = 'border-hozo-danger bg-hozo-danger text-hozo-on-danger'
const current = 'font-medium text-hozo-text'
const description = 'text-xs text-hozo-text-subtle'

// Not named `HozoStepper` here: compiled output imports a runtime component
// under that name for the `<Stepper>` below (#670).
function StyledStepper({
  className,
  stepClassName,
  currentStepClassName,
  indicatorClassName,
  completedIndicatorClassName,
  currentIndicatorClassName,
  errorIndicatorClassName,
  descriptionClassName,
  ...rest
}: HozoStepperProps) {
  return (
    <Stepper
      {...rest}
      className={cx(list, className)}
      stepClassName={cx(step, stepClassName)}
      currentStepClassName={cx(current, currentStepClassName)}
      indicatorClassName={cx(indicator, indicatorClassName)}
      completedIndicatorClassName={cx(indicatorDone, completedIndicatorClassName)}
      currentIndicatorClassName={cx(indicatorCurrent, currentIndicatorClassName)}
      errorIndicatorClassName={cx(indicatorError, errorIndicatorClassName)}
      descriptionClassName={cx(description, descriptionClassName)}
    />
  )
}

export {
  type HozoStepperProps as StepperProps,
  StyledStepper as HozoStepper,
  StyledStepper as Stepper,
}
