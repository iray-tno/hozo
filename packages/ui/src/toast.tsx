/**
 * Toasts with a look (#2657): `@hozo/patterns`' queue and viewport, drawn as
 * cards stacked in the bottom end corner.
 *
 * The pattern owns everything that is not a look: the queue, the clock that
 * stops while a toast is read or reached for, the announcing, and that focus
 * never moves to a toast. This file decides where the list sits and what a
 * toast looks like, and nothing else.
 *
 * `ToastProvider` and `useToast` are the pattern's own, re-exported from
 * the package index so an application that uses `@hozo/ui` imports from one
 * place.
 */

import { cx } from '@hozo/core'
import { ToastViewport as ToastViewportPattern } from '@hozo/patterns'
import { CloseMark } from './marks.tsx'

export interface HozoToasterProps {
  /** The list's name. "Notifications" unless given. */
  accessibilityLabel?: string
  /** Added to the list's look: where it sits, how wide it is. */
  className?: string
}

// React Native has no `fixed`: `absolute` is from the portal's host, or from the
// parent in an app without one.
const list =
  'absolute web:fixed bottom-4 end-4 start-4 z-50 flex flex-col gap-2 sm:start-auto sm:w-96'
const toast =
  'flex flex-row items-center gap-3 rounded-hozo-surface border border-hozo-border bg-hozo-surface px-4 py-3 text-sm text-hozo-text-body shadow-hozo-surface'
// A `danger` toast has both lists. On the Web the later rule in the sheet wins,
// which is `toast`'s for the fill and the text, so those are written for the
// tone's attribute too, which outranks a plain class.
const danger =
  'border-hozo-danger bg-hozo-danger-subtle text-hozo-danger-text web:data-[hozo-toast-tone=danger]:bg-hozo-danger-subtle web:data-[hozo-toast-tone=danger]:text-hozo-danger-text'
const message = 'flex-1'
const action =
  'inline-flex min-h-6 items-center rounded-hozo-control px-2 font-semibold text-hozo-accent-text underline hover:bg-hozo-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'
const dismiss =
  'inline-flex size-6 items-center justify-center rounded-hozo-control text-hozo-text-muted hover:bg-hozo-surface-hover hover:text-hozo-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus'

/** Where toasts appear. Put one inside a `ToastProvider`. */
function StyledToaster({ accessibilityLabel, className }: HozoToasterProps) {
  return (
    <ToastViewportPattern
      accessibilityLabel={accessibilityLabel}
      className={cx(list, className)}
      toastClassName={toast}
      dangerToastClassName={danger}
      messageClassName={message}
      actionClassName={action}
      dismissClassName={dismiss}
      dismissIcon={<CloseMark />}
    />
  )
}

export {
  type HozoToasterProps as ToasterProps,
  StyledToaster as HozoToaster,
  StyledToaster as Toaster,
}
