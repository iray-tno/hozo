import { useHozoI18n, useHozoMessage } from '@hozo/behaviors'
import { Children, type ReactNode, useCallback, useRef, useState } from 'react'
import { carouselIndex } from './carousel-rules.ts'
import { joinStateClasses } from './state-classes.ts'

export interface HozoCarouselProps {
  /** One slide per child. */
  children?: ReactNode
  /**
   * What the slides are, "Featured products" -- required, because a reader
   * landing in the carousel hears this before anything else, and "carousel"
   * alone says nothing about what is in it.
   */
  accessibilityLabel: string
  /** The slide shown, counted from 0. Controlled with `onIndexChange`. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** What the previous and next controls show; chevrons by default. */
  previousIcon?: ReactNode
  nextIcon?: ReactNode
  /** The carousel: the `<section>` around the controls and the slides. */
  className?: string
  /** The row holding previous, the position and next. */
  controlsClassName?: string
  /** Previous and next. */
  controlClassName?: string
  /** The "2 / 5" between them. */
  positionClassName?: string
  /** Every slide; only the current one is drawn. */
  slideClassName?: string
  /**
   * A button per slide after the slides, to go straight to one -- what a
   * long set needs, where previous and next are many presses away. Off by
   * default: for three slides it is three more tab stops for little.
   */
  picker?: boolean
  /** The picker's row. */
  pickerClassName?: string
  /** Every picker button. */
  pickerItemClassName?: string
  /** Added to the current slide's picker button. */
  currentPickerItemClassName?: string
  testID?: string
}

/**
 * Slides shown one at a time, moved by previous and next (#2657).
 *
 * ## The shape is the WAI-ARIA carousel
 *
 * A `<section>` described as a carousel and named by `accessibilityLabel`,
 * so it is a landmark a reader can jump to; each slide a group described as
 * a slide and named "2 of 5". The controls come before the slides, so a
 * reader meets them before the content they move. Previous and next are
 * disabled at the ends rather than removed, so they do not move under a
 * pointer, and the slides' container is a polite live region, so pressing
 * next reads the new slide without moving focus off the button.
 *
 * ## It never moves by itself
 *
 * No auto-rotation. A slide that changes while it is being read, or while
 * a pointer is reaching for a link on it, is the most common accessibility
 * failure of carousels; WCAG 2.2.2 asks for a pause control at least, and
 * the controls to make that safe are more than the feature is worth here.
 *
 * ## Hidden slides stay mounted
 *
 * The others are `hidden`, not unmounted, so an image is not fetched again
 * on the way back and a form on a slide keeps what was typed into it.
 * A touch swipe moves as the buttons do.
 *
 * ## The picker is a group of buttons, not tabs
 *
 * With `picker`, a button per slide follows the slides, each named as the
 * slide is announced on Native ("Slide 2 of 5") and the current one
 * `aria-current`. WAI-ARIA also describes the picker as a tab list; that
 * asks for arrow keys between tabs and a tab panel per slide, and the slides
 * here are already groups in a live region. Buttons say what they do.
 */
export function HozoCarousel({
  children,
  accessibilityLabel,
  index,
  defaultIndex,
  onIndexChange,
  previousIcon,
  nextIcon,
  className,
  controlsClassName,
  controlClassName,
  positionClassName,
  slideClassName,
  picker = false,
  pickerClassName,
  pickerItemClassName,
  currentPickerItemClassName,
  testID,
}: HozoCarouselProps) {
  const message = useHozoMessage()
  const { dir } = useHozoI18n()
  const slides = Children.toArray(children)
  const count = slides.length
  const [uncontrolled, setUncontrolled] = useState(defaultIndex ?? 0)
  const current = carouselIndex(index ?? uncontrolled, count)
  const go = useCallback(
    (next: number) => {
      const target = carouselIndex(next, count)
      if (target === current) return
      if (index === undefined) setUncontrolled(target)
      onIndexChange?.(target)
    },
    [count, current, index, onIndexChange],
  )
  // Chevrons point the way the reading runs.
  const back = previousIcon ?? (dir === 'rtl' ? '›' : '‹')
  const forward = nextIcon ?? (dir === 'rtl' ? '‹' : '›')
  const touch = useRef<{ x: number; y: number } | null>(null)

  return (
    <section
      aria-roledescription={message('hozo.carousel.carousel')}
      aria-label={accessibilityLabel}
      className={className}
      data-testid={testID}
    >
      <div className={controlsClassName}>
        <button
          data-hozo-pressable=""
          type="button"
          aria-label={message('hozo.carousel.previous')}
          disabled={current <= 0}
          // What a `disabled:` class asks for here: see `accordion.tsx`.
          data-hozo-disabled={current <= 0 ? '' : undefined}
          className={controlClassName}
          onClick={() => go(current - 1)}
        >
          <span aria-hidden>{back}</span>
        </button>
        {/* The slide's own name says this to a reader. */}
        <span aria-hidden className={positionClassName}>
          {count ? `${current + 1} / ${count}` : null}
        </span>
        <button
          data-hozo-pressable=""
          type="button"
          aria-label={message('hozo.carousel.next')}
          disabled={current >= count - 1}
          data-hozo-disabled={current >= count - 1 ? '' : undefined}
          className={controlClassName}
          onClick={() => go(current + 1)}
        >
          <span aria-hidden>{forward}</span>
        </button>
      </div>
      <div
        aria-live="polite"
        onTouchStart={(event) => {
          const point = event.touches[0]
          touch.current = point ? { x: point.clientX, y: point.clientY } : null
        }}
        onTouchEnd={(event) => {
          const start = touch.current
          const point = event.changedTouches[0]
          touch.current = null
          if (!start || !point) return
          const dx = point.clientX - start.x
          // A swipe that is mostly vertical is the page scrolling.
          if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(point.clientY - start.y)) return
          // Content follows the finger: a swipe towards the start brings the
          // next slide in, which is leftwards in LTR and rightwards in RTL.
          const towardsStart = dir === 'rtl' ? dx > 0 : dx < 0
          go(towardsStart ? current + 1 : current - 1)
        }}
      >
        {slides.map((slide, at) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: a slide is its position; the children carry their own keys inside.
            key={at}
            role="group"
            aria-roledescription={message('hozo.carousel.slide')}
            // "2 of 5": the role description already says "slide".
            aria-label={message('hozo.carousel.slideName', { index: at + 1, count })}
            hidden={at !== current}
            className={slideClassName}
            style={at === current ? undefined : HIDDEN}
          >
            {slide}
          </div>
        ))}
      </div>
      {picker && count > 1 ? (
        <div role="group" aria-label={message('hozo.carousel.picker')} className={pickerClassName}>
          {slides.map((_, at) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: one button per position.
              key={at}
              data-hozo-pressable=""
              type="button"
              aria-label={message('hozo.carousel.position', { index: at + 1, count })}
              aria-current={at === current ? 'true' : undefined}
              className={joinStateClasses(
                pickerItemClassName,
                at === current && currentPickerItemClassName,
              )}
              onClick={() => go(at)}
            />
          ))}
        </div>
      ) : null}
    </section>
  )
}

/** Pixels a finger travels before it counts as a swipe. */
const SWIPE = 40

/**
 * Inline as well as `hidden`, because a slide class that sets `display`
 * would otherwise draw every slide at once.
 */
const HIDDEN = { display: 'none' } as const

export { HozoCarousel as Carousel, type HozoCarouselProps as CarouselProps }
