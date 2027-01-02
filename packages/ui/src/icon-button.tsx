/**
 * A button that is only an icon, in `HozoButton`'s tones and heights.
 *
 * `accessibilityLabel` is required, because an icon says nothing to a screen
 * reader. `HozoButton` cannot ask for it: its text is a name already.
 *
 * It does not wrap `HozoButton`. A size passed down as that button's
 * `className` would be in the caller's place, and a real caller's `size-8`
 * would then lose to it or win by the order of the sheet. So it repeats the
 * tones, for `button.tsx`'s reasons, and `icon-button.test.ts` fails when the
 * two differ.
 *
 * It has a size and no padding. The icon is centred in a square whatever its
 * own size is, and with `shape="round"` that is the centre of the circle.
 */

import { cx } from '@hozo/core'
import { Button as ButtonPrimitive, type ButtonProps } from '@hozo/primitives'
import type { HozoButtonSize, HozoButtonTone } from './button.tsx'
import { ButtonIcon } from './button-icon.tsx'
import type { HozoButtonIcon } from './sized-icon.tsx'

export type HozoIconButtonShape = 'square' | 'round'

export interface HozoIconButtonProps extends ButtonProps {
  /** What the button does, in words: an icon has no name of its own. */
  accessibilityLabel: string
  /**
   * `icon={Close}`, with `Close` from `lucide` or any data of that shape, or an
   * element. The button sets its size, unless an element has one of its own.
   */
  icon: HozoButtonIcon
  /** The icon is all there is: a button with text is a `Button` with an `icon`. */
  children?: never
  tone?: HozoButtonTone
  /** 44px, or 36px for `sm`: a `Button`'s height. */
  size?: HozoButtonSize
  /** `square` has a `Button`'s corners, to stand beside one. */
  shape?: HozoIconButtonShape
}

const ACCENT =
  'inline-flex items-center justify-center shrink-0 p-0 font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-accent text-hozo-on-accent hover:bg-hozo-accent-hover active:opacity-80 disabled:bg-hozo-surface-raised web:forced-colors:border'
const QUIET =
  'inline-flex items-center justify-center shrink-0 p-0 font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle text-hozo-text-body hover:bg-hozo-surface-hover active:opacity-80'
const DANGER =
  'inline-flex items-center justify-center shrink-0 p-0 font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-danger text-hozo-on-danger hover:bg-hozo-danger-text active:opacity-80 disabled:bg-hozo-surface-raised web:forced-colors:border'
const NEUTRAL =
  'inline-flex items-center justify-center shrink-0 p-0 font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-surface text-hozo-text-body border border-hozo-border-strong hover:bg-hozo-surface-hover active:opacity-80 disabled:bg-hozo-surface-raised'
const SM = 'size-9 text-sm'
const MD = 'size-11 text-base'
const SQUARE = 'rounded-hozo-control'
const ROUND = 'rounded-full'

export function HozoIconButton({
  tone = 'neutral',
  size = 'md',
  shape = 'square',
  icon,
  className,
  disabled,
  href,
  ...rest
}: HozoIconButtonProps) {
  const mark = <ButtonIcon icon={icon} size={size} at="alone" />
  if (tone === 'accent') {
    if (href !== undefined) {
      return (
        <ButtonPrimitive
          {...rest}
          href={href}
          disabled={disabled}
          className={cx(
            ACCENT,
            size === 'sm' ? SM : MD,
            shape === 'round' ? ROUND : SQUARE,
            className,
          )}
        >
          {mark}
        </ButtonPrimitive>
      )
    }
    return (
      <ButtonPrimitive
        {...rest}
        disabled={disabled}
        className={cx(
          ACCENT,
          size === 'sm' ? SM : MD,
          shape === 'round' ? ROUND : SQUARE,
          className,
        )}
      >
        {mark}
      </ButtonPrimitive>
    )
  }
  if (tone === 'quiet') {
    if (href !== undefined) {
      return (
        <ButtonPrimitive
          {...rest}
          href={href}
          disabled={disabled}
          className={cx(
            QUIET,
            size === 'sm' ? SM : MD,
            shape === 'round' ? ROUND : SQUARE,
            className,
          )}
        >
          {mark}
        </ButtonPrimitive>
      )
    }
    return (
      <ButtonPrimitive
        {...rest}
        disabled={disabled}
        className={cx(
          QUIET,
          size === 'sm' ? SM : MD,
          shape === 'round' ? ROUND : SQUARE,
          className,
        )}
      >
        {mark}
      </ButtonPrimitive>
    )
  }
  if (tone === 'danger') {
    if (href !== undefined) {
      return (
        <ButtonPrimitive
          {...rest}
          href={href}
          disabled={disabled}
          className={cx(
            DANGER,
            size === 'sm' ? SM : MD,
            shape === 'round' ? ROUND : SQUARE,
            className,
          )}
        >
          {mark}
        </ButtonPrimitive>
      )
    }
    return (
      <ButtonPrimitive
        {...rest}
        disabled={disabled}
        className={cx(
          DANGER,
          size === 'sm' ? SM : MD,
          shape === 'round' ? ROUND : SQUARE,
          className,
        )}
      >
        {mark}
      </ButtonPrimitive>
    )
  }
  if (href !== undefined) {
    return (
      <ButtonPrimitive
        {...rest}
        href={href}
        disabled={disabled}
        className={cx(
          NEUTRAL,
          size === 'sm' ? SM : MD,
          shape === 'round' ? ROUND : SQUARE,
          className,
        )}
      >
        {mark}
      </ButtonPrimitive>
    )
  }
  return (
    <ButtonPrimitive
      {...rest}
      disabled={disabled}
      className={cx(
        NEUTRAL,
        size === 'sm' ? SM : MD,
        shape === 'round' ? ROUND : SQUARE,
        className,
      )}
    >
      {mark}
    </ButtonPrimitive>
  )
}
