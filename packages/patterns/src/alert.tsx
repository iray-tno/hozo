/**
 * A message that may be announced when it appears or changes.
 *
 * WAI-ARIA's alert pattern, with the urgency a prop: `assertive` is
 * `role="alert"`, `polite` is `role="status"`, and `false` is neither. The
 * two roles carry their own urgency, so `aria-live` would repeat it -- and a
 * reader given both has been told the same thing twice and may believe the
 * quieter one.
 *
 * **The buttons are beside the live region, not in it.** A region is read out
 * whole when it appears, and "Payment failed, Try again, button, Dismiss" is
 * not the news. So with a title, an action or a dismiss button the role moves
 * from the box to the words. An alert with none of them is one element.
 *
 * It is here rather than in `@hozo/ui` because announcing differs per
 * platform (#983). `alert.native.tsx` is the other half. The look is the
 * caller's, through `className`.
 */

import { useHozoMessage } from '@hozo/behaviors'
import type { ReactNode } from 'react'

export type HozoAlertLive = 'polite' | 'assertive' | false

export interface HozoAlertAction {
  /** The button's words: "Try again", "View". */
  label: string
  onPress: () => void
}

export interface HozoAlertProps {
  children?: ReactNode
  /** What happened, in a few words, above the message. Not a heading. */
  title?: string
  /** One thing to do about it. Pressing it does not dismiss the alert. */
  action?: HozoAlertAction
  /**
   * Draws a button that calls this. The alert does not hide itself: stop
   * rendering it here.
   */
  onDismiss?: () => void
  /** What the dismiss button draws. An "×" by default. */
  dismissIcon?: ReactNode
  /** Whether, and how urgently, a change is announced. Not at all by default. */
  live?: HozoAlertLive
  className?: string
  /** The row the content and the dismiss button are in. */
  rowClassName?: string
  /** What holds the words and the action, beside the dismiss button. */
  contentClassName?: string
  titleClassName?: string
  actionClassName?: string
  dismissClassName?: string
}

export function HozoAlert({
  children,
  title,
  action,
  onDismiss,
  dismissIcon = '×',
  live = false,
  className,
  rowClassName,
  contentClassName,
  titleClassName,
  actionClassName,
  dismissClassName,
}: HozoAlertProps) {
  const role = live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined
  if (title === undefined && !action && !onDismiss)
    return (
      <div role={role} className={className}>
        {children}
      </div>
    )
  return (
    <div className={className}>
      <div className={rowClassName}>
        <div className={contentClassName}>
          <div role={role}>
            {title === undefined ? null : <div className={titleClassName}>{title}</div>}
            {children}
          </div>
          {action ? (
            <button type="button" className={actionClassName} onClick={() => action.onPress()}>
              {action.label}
            </button>
          ) : null}
        </div>
        {onDismiss ? (
          <DismissButton
            names={title ?? children}
            className={dismissClassName}
            onDismiss={onDismiss}
            icon={dismissIcon}
          />
        ) : null}
      </div>
    </div>
  )
}

function DismissButton({
  names,
  className,
  onDismiss,
  icon,
}: {
  /** What is dismissed, when it is words. */
  names: ReactNode
  className?: string
  onDismiss: () => void
  icon: ReactNode
}) {
  const message = useHozoMessage()
  return (
    <button
      type="button"
      className={className}
      aria-label={
        typeof names === 'string'
          ? message('hozo.alert.dismissNamed', { title: names })
          : message('hozo.alert.dismiss')
      }
      onClick={() => onDismiss()}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  )
}

export {
  HozoAlert as Alert,
  type HozoAlertAction as AlertAction,
  type HozoAlertLive as AlertLive,
  type HozoAlertProps as AlertProps,
}
