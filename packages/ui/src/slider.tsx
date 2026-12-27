/**
 * A slider with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is theirs and was verified where it lives: the pointer
 * capture that keeps a drag alive past the end of the track, the keys, the
 * arithmetic shared with the Native half. This file draws a rail, a fill and
 * a thumb.
 *
 * ## The one component here that has to know how the pattern positions things
 *
 * Every other component in this package could be given any class list at all.
 * This one cannot: the pattern moves the thumb by writing
 * `insetInlineStart: 40%` on it as an inline style, and an inline inset does
 * nothing to an element that is not positioned. So `absolute` on the thumb and
 * `relative` on the track are not a look, they are the contract, and
 * `slider.test.ts` checks them rather than trusting this comment.
 *
 * That is also why `thumbClassName` and `fillClassName` are not accepted. A
 * caller who replaced the thumb's list would not be restyling a slider, they
 * would be breaking one, and silently -- it renders, it takes focus, it
 * announces the right value, and it sits at the start of the track forever.
 * `className` still reaches the track, which is where a caller wants it: a
 * width, a margin, a vertical slider's height.
 *
 * ## Centred with margins rather than a transform
 *
 * `-ms-3` is half the thumb, taken off its inline start, and `-ms-` is
 * logical: it is `margin-right` under `dir="rtl"`, which is the direction the
 * pattern's own arithmetic already flips for. A `-translate-x-1/2` would have
 * centred it in one direction and pushed it a whole thumb's width off in the
 * other -- and the bug only appears in a locale nobody demoes.
 *
 * ## Disabled is asked of two different elements
 *
 * `aria-disabled:` on the thumb and `disabled:` on the track, because that is
 * where the pattern puts each: the thumb carries `aria-disabled` for a reader,
 * and the track carries `data-hozo-disabled`, which is what Hozo's `disabled:`
 * variant compiles to. Neither is a prop of ours, so there is no second source
 * of truth to disagree with the first.
 *
 * ## 24px, which is a rule rather than a taste
 *
 * The thumb is `size-6` and the track is as tall, because WCAG 2.5.8 asks for
 * 24 by 24 and a slider is the control that most invites a 12px dot. #636 is
 * the same finding about a one-glyph button. The rail and fill are 8px inside
 * that 24, so the thing a finger has to hit is the full 24 rather than the
 * part that looks like a slider.
 *
 * ## The rail is an element, and centred by insets
 *
 * It was the track's `::before`, which React Native does not have, so a
 * Native slider showed only its fill, at the top of the track (#1205). Now it
 * is the pattern's `railClassName`. Rail and fill are centred by
 * `inset-y-2` -- eight pixels each side of eight in twenty-four -- rather
 * than `inset-y-0 my-auto`, with which the Native fill sat at the top of
 * the track. Insets alone mean the same thing to a browser and to Yoga.
 */

import { cx } from '@hozo/core'
import { Slider as SliderPattern, type SliderProps } from '@hozo/patterns'

/**
 * The pattern's props, less the two class lists that are load-bearing.
 *
 * `style` and friends are not mentioned: they are the Native half's and this
 * package has no opinion about them.
 */
export type HozoSliderProps = Omit<
  SliderProps,
  'thumbClassName' | 'fillClassName' | 'railClassName'
>

/**
 * A track, a fill and a thumb, for each orientation.
 *
 * Written out in full and chosen by a branch, like every other list in this
 * package -- Tailwind's scanner and Hozo's compiler both have to read them
 * without running the code.
 *
 * The colours behind `web:forced-colors:` are for the reason `toggle.tsx` gives.
 */
const HORIZONTAL = {
  rail: 'absolute inset-x-0 inset-y-2 rounded-full bg-hozo-border web:forced-colors:outline-1 web:forced-colors:-outline-offset-1',
  fill: 'absolute inset-y-2 start-0 rounded-full bg-hozo-accent web:forced-colors:bg-[Highlight]',
  thumb:
    'absolute inset-y-0 -ms-3 size-6 rounded-full border-2 border-hozo-accent bg-hozo-surface shadow-hozo-surface cursor-grab hover:border-hozo-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-disabled:cursor-not-allowed aria-disabled:border-hozo-border-strong aria-disabled:bg-hozo-surface-raised web:forced-colors:aria-disabled:border-[GrayText]',
} as const

/**
 * The vertical set, which the pattern drives from `bottom` rather than
 * `insetInlineStart` -- so the thumb is centred the other way round.
 */
const VERTICAL = {
  rail: 'absolute inset-y-0 inset-x-2 rounded-full bg-hozo-border web:forced-colors:outline-1 web:forced-colors:-outline-offset-1',
  fill: 'absolute inset-x-2 bottom-0 rounded-full bg-hozo-accent web:forced-colors:bg-[Highlight]',
  thumb:
    'absolute inset-x-0 -mb-3 size-6 rounded-full border-2 border-hozo-accent bg-hozo-surface shadow-hozo-surface cursor-grab hover:border-hozo-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus aria-disabled:cursor-not-allowed aria-disabled:border-hozo-border-strong aria-disabled:bg-hozo-surface-raised web:forced-colors:aria-disabled:border-[GrayText]',
} as const

/**
 * The track, apart from the two sets because a caller's class joins it, and so
 * the compiler has to read the list (#3090). It reads a constant, not a
 * property of one, and no `disabled:` in a class that is there on a condition.
 */
const TRACK = 'relative touch-none select-none cursor-pointer disabled:cursor-not-allowed'

export function HozoSlider({ className, orientation, ...rest }: HozoSliderProps) {
  const own = orientation === 'vertical' ? VERTICAL : HORIZONTAL
  return (
    <SliderPattern
      {...rest}
      orientation={orientation}
      // A vertical track has to get its height from somewhere. `h-40` is a
      // default and not a decision; pass `className` to say otherwise.
      className={cx(TRACK, orientation === 'vertical' ? 'h-40 w-6' : 'h-6 w-full', className)}
      railClassName={own.rail}
      fillClassName={own.fill}
      thumbClassName={own.thumb}
    />
  )
}

export { HozoSlider as Slider, type HozoSliderProps as SliderProps }
