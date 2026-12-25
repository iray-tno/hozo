/**
 * A separator with a look, over `@hozo/semantics`' `Separator`.
 *
 * The semantics are the primitive's: an `<hr>` on the Web and a View with
 * `role="separator"` on React Native, `aria-orientation` when it stands
 * upright, and nothing read at all when `decorative` -- a line between two
 * groups a reader already hears as groups is decoration, and saying
 * "separator" there is noise. This file draws a one-pixel rule.
 *
 * The orientation picks the class list here, from the prop, rather than by
 * an `aria-[orientation=vertical]:` variant: React Native has no attribute
 * selectors, and a vertical rule needs a different width and height there
 * as much as on the Web.
 */

import { cx, Separator, type SeparatorProps } from '@hozo/core'

export type HozoSeparatorProps = SeparatorProps

// `border-0` clears the browser's inset border on `<hr>`, so the colour is
// the background's on both platforms; `shrink-0` keeps the rule from being
// squeezed to nothing in a flex row or column. A contrast theme drops that
// background unless it names one of the theme's own colours (`toggle.tsx`).
// The two backgrounds are apart from the shapes because React Native would
// read a branch with a `web:` class in it at run time.
const line = 'shrink-0 border-0 bg-hozo-border web:forced-colors:bg-[CanvasText]'
const horizontal = 'h-px w-full'
// `self-stretch` so an upright rule is as tall as the row it divides, which
// has no height of its own to give it. `h-auto` because only an automatic
// height stretches, and both platforms give the rule another one: Tailwind's
// preflight sets `hr { height: 0 }`, and the Native primitive is a line's
// thickness tall until it knows the orientation.
const vertical = 'h-auto w-px self-stretch'

// Not named `HozoSeparator`, so the compiled output's runtime import has the
// name to itself (#670).
function StyledSeparator({ orientation = 'horizontal', className, ...rest }: HozoSeparatorProps) {
  return (
    <Separator
      {...rest}
      orientation={orientation}
      className={cx(line, orientation === 'vertical' ? vertical : horizontal, className)}
    />
  )
}

export {
  type HozoSeparatorProps as SeparatorProps,
  StyledSeparator as HozoSeparator,
  StyledSeparator as Separator,
}
