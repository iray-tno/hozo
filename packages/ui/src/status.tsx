/**
 * A badge and an alert: a word with a colour, and a sentence with a role.
 *
 * `Badge` is a look over `@hozo/semantics`' `Badge`, which owns what it
 * means. A word badge is a `<span>` with no role, because a coloured word is
 * decoration around text that says the same thing -- a badge reading "Draft"
 * beside a title a reader has already heard adds nothing, and a badge whose
 * colour is the only thing saying "error" is a badge a colour-blind reader
 * cannot read either. The word carries the meaning; the colour repeats it. A
 * `count` badge is the other case, and the semantic one handles it: the digit
 * is drawn and its `accessibilityLabel` ("3 unread messages") is what is read.
 *
 * `Alert` is a look over `@hozo/patterns`' `Alert`, which owns the
 * announcing: `role="status"` for something that appeared, `role="alert"`
 * for something that went wrong, and on React Native a live region on
 * Android and an announcement on iOS (#983). The difference is whether a
 * reader interrupts itself to say it. That is a decision about urgency, which
 * is the caller's, so it is a prop.
 *
 * With a title, an action or a dismiss button it is a row, and the live
 * region is the words in it: the buttons are not part of what is announced.
 *
 * An alert rendered with the page rather than in response to something is
 * announced on load, which is right for "your session expired" and wrong for
 * a decorative notice. The caller who wants the second one wants `tone`
 * without `live`, and can say so.
 */

import { Badge, cx } from '@hozo/core'
import { type AlertAction, Alert as AlertPattern } from '@hozo/patterns'
import type { ReactNode } from 'react'
import { CloseMark } from './marks.tsx'

export type HozoStatusTone = 'neutral' | 'accent' | 'danger'

export interface HozoBadgeProps {
  children?: ReactNode
  /** A number to show instead of `children`; see `accessibilityLabel`. */
  count?: number
  /** Above this, the badge shows `99+`. */
  max?: number
  /** What a count is read as -- "3 unread messages". */
  accessibilityLabel?: string
  tone?: HozoStatusTone
  className?: string
}

export interface HozoAlertProps {
  children?: ReactNode
  /** What happened, in a few words, above the message. Not a heading. */
  title?: string
  /** One thing to do about it. Pressing it does not dismiss the alert. */
  action?: AlertAction
  /**
   * Draws a button that calls this. The alert does not hide itself: stop
   * rendering it here.
   */
  onDismiss?: () => void
  tone?: HozoStatusTone
  /**
   * Whether a reader announces it when it appears.
   *
   * `'polite'` waits for a pause, `'assertive'` interrupts, and `false` --
   * the default -- is a box that is simply on the page. Defaulting to silence
   * because an alert rendered with the page announces on load, and a notice
   * that does that on every visit is one people turn the reader off for.
   */
  live?: 'polite' | 'assertive' | false
  className?: string
}

// For a contrast theme, which drops the fill. Apart from the tones, because
// React Native would read a branch with a `web:` class in it at run time.
const badgeEdge = 'web:forced-colors:border'
const badgeNeutral =
  'inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-hozo-surface-raised text-hozo-text-body'
const badgeAccent =
  'inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-hozo-accent-subtle text-hozo-accent-text'
const badgeDanger =
  'inline-flex items-center rounded-full px-2 py-1 text-xs font-medium bg-hozo-danger-subtle text-hozo-danger-text'

const alertNeutral =
  'rounded-hozo-surface border px-4 py-3 text-sm border-hozo-border bg-hozo-surface-sunken text-hozo-text-body'
const alertAccent =
  'rounded-hozo-surface border px-4 py-3 text-sm border-hozo-accent bg-hozo-accent-subtle text-hozo-accent-text'
const alertDanger =
  'rounded-hozo-surface border px-4 py-3 text-sm border-hozo-danger bg-hozo-danger-subtle text-hozo-danger-text'

const alertRow = 'flex flex-row items-start gap-3'
const alertContent = 'flex min-w-0 flex-1 flex-col items-start gap-2'
const alertTitle = 'font-semibold'

// The browser gives a `<button>` a colour of its own, so the alert's is said again.
const wordsNeutral = 'text-hozo-text-body'
const wordsAccent = 'text-hozo-accent-text'
const wordsDanger = 'text-hozo-danger-text'
const alertAction =
  'inline-flex items-center rounded-hozo-control border-0 bg-transparent p-0 text-start text-sm leading-6 font-semibold underline cursor-pointer active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const alertDismiss =
  'inline-flex size-6 items-center justify-center rounded-hozo-control border-0 bg-transparent p-0 text-base cursor-pointer active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'

// Not named `HozoBadge` here: compiled output imports a runtime component
// under that name for the `<Badge>` below (#670), so the local binding takes
// another and the export restores the public name.
function StyledBadge({
  children,
  count,
  max,
  accessibilityLabel,
  tone = 'neutral',
  className,
}: HozoBadgeProps) {
  return (
    <Badge
      count={count}
      max={max}
      accessibilityLabel={accessibilityLabel}
      // Written in place, through `cx`: the compiler reads a condition over
      // constants, and not a template or a local it has to follow (#2509).
      className={cx(
        badgeEdge,
        tone === 'accent' ? badgeAccent : tone === 'danger' ? badgeDanger : badgeNeutral,
        className,
      )}
    >
      {children}
    </Badge>
  )
}

export function HozoAlert({
  children,
  title,
  action,
  onDismiss,
  tone = 'neutral',
  live = false,
  className,
}: HozoAlertProps) {
  return (
    <AlertPattern
      live={live}
      title={title}
      action={action}
      onDismiss={onDismiss}
      dismissIcon={<CloseMark />}
      // In place for the compiler, as the badge's: it also hands the text styles
      // here to a `Text` a caller puts inside (see `text_forwarding.rs`).
      className={cx(
        tone === 'accent' ? alertAccent : tone === 'danger' ? alertDanger : alertNeutral,
        className,
      )}
      rowClassName={alertRow}
      contentClassName={alertContent}
      titleClassName={alertTitle}
      actionClassName={cx(
        alertAction,
        tone === 'accent' ? wordsAccent : tone === 'danger' ? wordsDanger : wordsNeutral,
      )}
      dismissClassName={cx(
        alertDismiss,
        tone === 'accent' ? wordsAccent : tone === 'danger' ? wordsDanger : wordsNeutral,
      )}
    >
      {children}
    </AlertPattern>
  )
}

export {
  HozoAlert as Alert,
  type HozoAlertProps as AlertProps,
  type HozoBadgeProps as BadgeProps,
  type HozoStatusTone as StatusTone,
  StyledBadge as Badge,
  StyledBadge as HozoBadge,
}
