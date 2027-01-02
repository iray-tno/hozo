/**
 * A carousel with a look (#2657), wearing `@hozo/patterns`.
 *
 * The pattern decides the structure -- a named carousel of slides, previous
 * and next before them, one slide drawn, nothing moving on its own -- and
 * this file draws it: a surface, the controls in a row above the slides with
 * the position between them, buttons the size of Pagination's.
 *
 * A caller's classes are added after these, through `cx`, which the
 * compiler reads through.
 */

import { cx } from '@hozo/core'
import { Carousel as CarouselPattern, type CarouselProps } from '@hozo/patterns'
import { BackMark, ForwardMark } from './marks.tsx'

export type HozoCarouselProps = CarouselProps

const root =
  'flex flex-col gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface p-3 text-hozo-text-body'
const controls = 'flex flex-row items-center justify-between gap-2'
const control =
  'inline-flex min-w-9 h-9 px-2 items-center justify-center rounded-hozo-control border border-hozo-border text-hozo-text cursor-pointer hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:text-hozo-text-subtle disabled:cursor-not-allowed disabled:hover:bg-transparent'
const position = 'text-sm text-hozo-text-subtle tabular-nums'
const slide = 'flex flex-col gap-2'
const picker = 'flex flex-row flex-wrap items-center justify-center gap-1'
// A 24-pixel target with an 8-pixel dot drawn inside it by the surface-coloured
// border, so the dot can stay small without the target shrinking with it. A
// contrast theme would draw that border as a ring, so it is the page's colour
// there, and the current dot is a larger one.
//
// The current dot has this list and `pickerCurrent`. On the Web the later rule
// in the sheet decides between them, which is the grey, so there the grey is
// for the other dots. `:where` keeps it from outweighing a caller's class.
const pickerItem =
  'size-6 rounded-full border-8 border-hozo-surface native:bg-hozo-border native:hover:bg-hozo-border-strong web:[:where(&:not([aria-current]))]:bg-hozo-border web:[:where(&:not([aria-current]))]:hover:bg-hozo-border-strong cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border-[Canvas] web:forced-colors:bg-[CanvasText] web:forced-colors:hover:bg-[CanvasText]'
// It repeats the ring: a class list that styles hover carries its own ring, so
// none of them can lose it when another is dropped.
const pickerCurrent =
  'bg-hozo-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus web:forced-colors:border-4 web:forced-colors:bg-[Highlight] web:forced-colors:hover:bg-[Highlight]'

// Not named `HozoCarousel` here: compiled output imports a runtime
// component by that name, and a local binding of the same name would
// shadow it.
function StyledCarousel({
  className,
  controlsClassName,
  controlClassName,
  positionClassName,
  slideClassName,
  pickerClassName,
  pickerItemClassName,
  currentPickerItemClassName,
  previousIcon = <BackMark />,
  nextIcon = <ForwardMark />,
  ...props
}: HozoCarouselProps) {
  return (
    <CarouselPattern
      {...props}
      previousIcon={previousIcon}
      nextIcon={nextIcon}
      className={cx(root, className)}
      controlsClassName={cx(controls, controlsClassName)}
      controlClassName={cx(control, controlClassName)}
      positionClassName={cx(position, positionClassName)}
      slideClassName={cx(slide, slideClassName)}
      pickerClassName={cx(picker, pickerClassName)}
      pickerItemClassName={cx(pickerItem, pickerItemClassName)}
      currentPickerItemClassName={cx(pickerCurrent, currentPickerItemClassName)}
    />
  )
}

export {
  type HozoCarouselProps as CarouselProps,
  StyledCarousel as Carousel,
  StyledCarousel as HozoCarousel,
}
