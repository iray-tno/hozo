/**
 * A button with a look, wrapping the `Button` primitive and adding no behaviour.
 *
 * No role, no keyboard contract, no state machine -- all of that is the
 * primitive's, verified where it lives. This file picks class names. That is
 * the constraint the whole package rests on (#638 §2): a styled layer that
 * implements behaviour becomes a second implementation of the same widget, and
 * then the one people use is not the one the Verification Matrix covers.
 *
 * `href` passes through, because the primitive already becomes a `Link` when
 * given one. A styled button that silently turned into an unstyled anchor
 * would be exactly the kind of gap this package exists to close.
 *
 * It is taken out by name and the element is chosen by whether it was passed.
 * `rest` then provably holds no `href`, so the compiler can decide `<a>` or
 * `<button>` at build time on the Web instead of keeping the primitive to
 * decide at runtime (#656). `href={href}` on one element regardless would
 * make every button an anchor, including one whose `href` is undefined.
 *
 * ## Why the class lists are literals, inside `cx`
 *
 * Every tone is a complete literal -- a module-level `const`, which the
 * compiler reads as the string it holds (#656) -- in its own element, rather
 * than pieces joined at runtime. Two different tools need to see them and neither runs the
 * code: Tailwind's scanner has to find the class names to emit their CSS, and
 * Hozo's compiler compiles a `className` it can read statically and falls back
 * to the project-wide candidate sheet for one it cannot. A library whose own
 * classes take the fallback path would be arguing against itself.
 *
 * And on React Native the fallback could not carry a state at all: `hover:`,
 * `active:`, `disabled:` and `focus-visible:` were refused there with a runtime
 * warning, because a style object has no way to hold them. These were written
 * as `` `${own} ${className}` ``, which the compiler could not read then, so on device
 * this button had no pressed, hovered, focused or disabled look.
 *
 * `cx`, from `@hozo/core`, is what lets the caller's `className` join without
 * taking the rest down with it: the compiler decomposes a `cx` call argument by
 * argument, as it does `clsx`'s, so the literal compiles and only `className`
 * falls back. A literal carrying a variant also falls back once it sits under
 * a ternary or `&&`, which is why the tone picks an element rather than a
 * string. The size carries no variant, so it can.
 *
 * `disabled` is passed by name rather than inside `rest`. The compiler wires
 * `disabled:` on Native to the prop it can see on the element, and a spread
 * hides it.
 *
 * It is repetitive on purpose. The alternative -- `[base, tones[tone]].join()`
 * -- reads better and is invisible to both tools. The constants keep each
 * list in one place; the elements around them repeat.
 */

import { cx } from '@hozo/core'
import { Button as ButtonPrimitive, type ButtonProps } from '@hozo/primitives'
import { ButtonIcon } from './button-icon.tsx'
import type { HozoButtonIcon } from './sized-icon.tsx'

/** How loud the button is. Finite and closed, so a compiler can enumerate it. */
export type HozoButtonTone = 'accent' | 'neutral' | 'quiet' | 'danger'

export type HozoButtonSize = 'sm' | 'md'

export type HozoButtonShape = 'square' | 'pill'

export type HozoButtonIconPosition = 'start' | 'end' | 'top'

export interface HozoButtonProps extends ButtonProps {
  tone?: HozoButtonTone
  size?: HozoButtonSize
  /**
   * An icon to stand beside the text: `icon={Save}`, with `Save` from `lucide`
   * or any data of that shape, or an element. The button sets its size and
   * spacing, and hides it from screen readers, which read the text.
   */
  icon?: HozoButtonIcon | false | null
  /** Before the text, after it, or above it. */
  iconPosition?: HozoButtonIconPosition
  /**
   * `pill` has round ends, with the icon in the centre of one. With the icon on
   * top it stays `square`: the text below would meet the curve.
   */
  shape?: HozoButtonShape
}

// A contrast theme drops the fill (`toggle.tsx` says how), and bare text would be
// left. So `ACCENT` and `DANGER` have a border there, as `NEUTRAL` always has.
const ACCENT =
  'font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-accent text-hozo-on-accent hover:bg-hozo-accent-hover active:opacity-80 disabled:bg-hozo-surface-raised web:forced-colors:border'
const QUIET =
  'font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle text-hozo-text-body hover:bg-hozo-surface-hover active:opacity-80'
const DANGER =
  'font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-danger text-hozo-on-danger hover:bg-hozo-danger-text active:opacity-80 disabled:bg-hozo-surface-raised web:forced-colors:border'
const NEUTRAL =
  'font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-surface text-hozo-text-body border border-hozo-border-strong hover:bg-hozo-surface-hover active:opacity-80 disabled:bg-hozo-surface-raised'
const SM = 'inline-flex items-center justify-center gap-2 rounded-hozo-control px-3 py-2 text-sm'
const MD = 'inline-flex items-center justify-center gap-2 rounded-hozo-control px-4 py-3 text-sm'
// At a round end the text stops before the curve: the padding is more than the radius.
const SM_PILL = 'inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-sm'
const MD_PILL = 'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm'
const SM_TOP =
  'inline-flex items-center justify-center flex-col gap-1 rounded-hozo-control px-2 py-1 text-xs'
const MD_TOP =
  'inline-flex items-center justify-center flex-col gap-1 rounded-hozo-control px-3 py-2 text-xs'

// `NEUTRAL` has a border and the others have none. Its padding is 1px less, so
// that a row of buttons has one height and the icon stays where it was.
const BORDERED_SM =
  'inline-flex items-center justify-center gap-2 rounded-hozo-control px-[11px] py-[7px] text-sm'
const BORDERED_MD =
  'inline-flex items-center justify-center gap-2 rounded-hozo-control px-[15px] py-[11px] text-sm'
const BORDERED_SM_PILL =
  'inline-flex items-center justify-center gap-2 rounded-full px-[19px] py-[7px] text-sm'
const BORDERED_MD_PILL =
  'inline-flex items-center justify-center gap-2 rounded-full px-[23px] py-[11px] text-sm'
const BORDERED_SM_TOP =
  'inline-flex items-center justify-center flex-col gap-1 rounded-hozo-control px-[7px] py-[3px] text-xs'
const BORDERED_MD_TOP =
  'inline-flex items-center justify-center flex-col gap-1 rounded-hozo-control px-[11px] py-[7px] text-xs'

/**
 * The focus ring lives in every one of these, and that is the point.
 *
 * The demo this package's look was taken from had
 * `focus-visible:outline-indigo-600` in four places and nothing at all in most
 * of the rest. A ring that is part of the only class list a button can have is
 * a ring that cannot be forgotten.
 *
 * `active:opacity-80` is the pressed look, the same on every tone. On a touch
 * screen there is no hover, so without it a tap changes nothing until whatever
 * it started finishes. It is opacity rather than a colour per tone because a
 * press lasts a moment and needs to be seen, not matched to a palette; and
 * `transition-colors` leaves opacity out, so it shows at once.
 *
 * `disabled:` rather than a branch in TypeScript: the primitive renders the
 * real `disabled` attribute, so the selector is already true and a second
 * source of truth is one that can disagree.
 */
export function HozoButton({
  tone = 'neutral',
  size = 'md',
  shape = 'square',
  icon,
  iconPosition = 'start',
  className,
  disabled,
  href,
  children,
  ...rest
}: HozoButtonProps) {
  const mark = icon ? (
    <ButtonIcon icon={icon} size={size} at={iconPosition} pill={shape === 'pill'} />
  ) : null
  const before = iconPosition === 'end' ? null : mark
  const after = iconPosition === 'end' ? mark : null
  if (tone === 'accent') {
    if (href !== undefined) {
      return (
        <ButtonPrimitive
          {...rest}
          href={href}
          disabled={disabled}
          className={cx(
            ACCENT,
            iconPosition === 'top' && size === 'sm'
              ? SM_TOP
              : iconPosition === 'top'
                ? MD_TOP
                : shape === 'pill' && size === 'sm'
                  ? SM_PILL
                  : shape === 'pill'
                    ? MD_PILL
                    : size === 'sm'
                      ? SM
                      : MD,
            className,
          )}
        >
          {before}
          {children}
          {after}
        </ButtonPrimitive>
      )
    }
    return (
      <ButtonPrimitive
        {...rest}
        disabled={disabled}
        className={cx(
          ACCENT,
          iconPosition === 'top' && size === 'sm'
            ? SM_TOP
            : iconPosition === 'top'
              ? MD_TOP
              : shape === 'pill' && size === 'sm'
                ? SM_PILL
                : shape === 'pill'
                  ? MD_PILL
                  : size === 'sm'
                    ? SM
                    : MD,
          className,
        )}
      >
        {before}
        {children}
        {after}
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
            iconPosition === 'top' && size === 'sm'
              ? SM_TOP
              : iconPosition === 'top'
                ? MD_TOP
                : shape === 'pill' && size === 'sm'
                  ? SM_PILL
                  : shape === 'pill'
                    ? MD_PILL
                    : size === 'sm'
                      ? SM
                      : MD,
            className,
          )}
        >
          {before}
          {children}
          {after}
        </ButtonPrimitive>
      )
    }
    return (
      <ButtonPrimitive
        {...rest}
        disabled={disabled}
        className={cx(
          QUIET,
          iconPosition === 'top' && size === 'sm'
            ? SM_TOP
            : iconPosition === 'top'
              ? MD_TOP
              : shape === 'pill' && size === 'sm'
                ? SM_PILL
                : shape === 'pill'
                  ? MD_PILL
                  : size === 'sm'
                    ? SM
                    : MD,
          className,
        )}
      >
        {before}
        {children}
        {after}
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
            iconPosition === 'top' && size === 'sm'
              ? SM_TOP
              : iconPosition === 'top'
                ? MD_TOP
                : shape === 'pill' && size === 'sm'
                  ? SM_PILL
                  : shape === 'pill'
                    ? MD_PILL
                    : size === 'sm'
                      ? SM
                      : MD,
            className,
          )}
        >
          {before}
          {children}
          {after}
        </ButtonPrimitive>
      )
    }
    return (
      <ButtonPrimitive
        {...rest}
        disabled={disabled}
        className={cx(
          DANGER,
          iconPosition === 'top' && size === 'sm'
            ? SM_TOP
            : iconPosition === 'top'
              ? MD_TOP
              : shape === 'pill' && size === 'sm'
                ? SM_PILL
                : shape === 'pill'
                  ? MD_PILL
                  : size === 'sm'
                    ? SM
                    : MD,
          className,
        )}
      >
        {before}
        {children}
        {after}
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
          iconPosition === 'top' && size === 'sm'
            ? BORDERED_SM_TOP
            : iconPosition === 'top'
              ? BORDERED_MD_TOP
              : shape === 'pill' && size === 'sm'
                ? BORDERED_SM_PILL
                : shape === 'pill'
                  ? BORDERED_MD_PILL
                  : size === 'sm'
                    ? BORDERED_SM
                    : BORDERED_MD,
          className,
        )}
      >
        {before}
        {children}
        {after}
      </ButtonPrimitive>
    )
  }
  return (
    <ButtonPrimitive
      {...rest}
      disabled={disabled}
      className={cx(
        NEUTRAL,
        iconPosition === 'top' && size === 'sm'
          ? BORDERED_SM_TOP
          : iconPosition === 'top'
            ? BORDERED_MD_TOP
            : shape === 'pill' && size === 'sm'
              ? BORDERED_SM_PILL
              : shape === 'pill'
                ? BORDERED_MD_PILL
                : size === 'sm'
                  ? BORDERED_SM
                  : BORDERED_MD,
        className,
      )}
    >
      {before}
      {children}
      {after}
    </ButtonPrimitive>
  )
}
