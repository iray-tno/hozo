/**
 * Where toasts are drawn and how they are announced, on the Web (#2657).
 *
 * The queue and its clocks are `toast-queue.ts`, shared with React Native.
 * This half decides three things a browser does its own way.
 *
 * **Announcing.** Two live regions are always in the page: a polite one
 * (`role="status"`) and an assertive one (`role="alert"`) for `danger`. A new
 * toast's message is written into one of them. A region has to exist before
 * its text changes for a reader to say the change, which a toast mounted with
 * its text already in it does not do reliably. The toasts themselves carry no
 * live role, or a message would be heard twice.
 *
 * **Reaching them.** The list is a landmark named "Notifications", so a
 * reader can find it, and F8 moves focus to it from anywhere while it holds a
 * toast -- a key few pages and no browser claim. Focus is never moved there
 * by a toast appearing.
 *
 * **Above everything.** The list is put in the browser's top layer, as a
 * manual popover, while it holds a toast. A toast drawn `fixed` inside an
 * ancestor with its own stacking context -- a docs page's content pane, a
 * z-indexed layout column -- is otherwise painted and hit-tested beneath
 * whatever that ancestor sits under, which is where its Undo button stops
 * working. The top layer needs no portal; a browser without popovers shows
 * the list where it is.
 *
 * **Stopping the clock.** Pointer over the list, focus inside it, or the tab
 * being hidden pauses every toast. Escape dismisses the toast focus is in.
 */

import { useHozoMessage } from '@hozo/behaviors'
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { type HozoToast, useToastState } from './toast-queue.ts'

export interface HozoToastViewportProps {
  /** The landmark's name. "Notifications" unless given. */
  accessibilityLabel?: string
  /** The list: where it sits on the screen and how toasts stack. */
  className?: string
  /** Each toast. */
  toastClassName?: string
  /** Added to a `danger` toast after `toastClassName`. */
  dangerToastClassName?: string
  /** The message inside a toast. */
  messageClassName?: string
  /** The action button, when a toast has one. */
  actionClassName?: string
  /** The dismiss button on every toast. */
  dismissClassName?: string
  /** What the dismiss button shows. "×" unless given; it is named either way. */
  dismissIcon?: React.ReactNode
}

// Off screen but in the accessibility tree, as a live region has to be.
// A popover's user-agent box (centred, bordered, inset 0) undone, so the
// list's own classes place it.
const layer: React.CSSProperties = {
  inset: 'auto',
  margin: 0,
  padding: 0,
  border: 0,
  background: 'transparent',
  overflow: 'visible',
}

const hidden: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
}

function join(...lists: (string | undefined)[]): string | undefined {
  const joined = lists.filter(Boolean).join(' ')
  return joined || undefined
}

export function HozoToastViewport({
  accessibilityLabel,
  className,
  toastClassName,
  dangerToastClassName,
  messageClassName,
  actionClassName,
  dismissClassName,
  dismissIcon = '×',
}: HozoToastViewportProps) {
  const { visible, dismiss, pause, announcements } = useToastState()
  const message = useHozoMessage()
  const list = useRef<HTMLOListElement>(null)
  const section = useRef<HTMLElement>(null)
  const label = message('hozo.toast.region', {}, accessibilityLabel)

  // F8 from anywhere reaches the list while it has something in it.
  useEffect(() => {
    if (visible.length === 0 || typeof document === 'undefined') return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'F8' || event.defaultPrevented) return
      if (list.current?.contains(document.activeElement)) return
      event.preventDefault()
      list.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [visible.length])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVisibility = () => pause('hidden', document.visibilityState === 'hidden')
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      pause('hidden', false)
    }
  }, [pause])

  const showing = visible.length > 0
  useEffect(() => {
    const element = section.current
    if (!element || typeof element.showPopover !== 'function') return
    const open = element.matches(':popover-open')
    if (showing && !open) element.showPopover()
    else if (!showing && open) element.hidePopover()
  }, [showing])

  // A toast that leaves while focus is in it would drop focus on the body;
  // the list keeps it instead, and is released when it empties.
  useEffect(() => {
    if (visible.length > 0) return
    pause('focus', false)
    pause('hover', false)
  }, [visible.length, pause])

  // Each region says its own latest message, so a polite one shown in the
  // same tick as a danger one is not lost.
  const polite = announcements.findLast((item) => item.tone !== 'danger') ?? null
  const assertive = announcements.findLast((item) => item.tone === 'danger') ?? null

  return (
    <>
      <div role="status" style={hidden}>
        {polite ? <span key={polite.id}>{polite.message}</span> : null}
      </div>
      <div role="alert" style={hidden}>
        {assertive ? <span key={assertive.id}>{assertive.message}</span> : null}
      </div>
      <section ref={section} aria-label={label} popover="manual" style={layer}>
        <ol
          ref={list}
          tabIndex={-1}
          className={className}
          onPointerEnter={() => pause('hover', true)}
          onPointerLeave={() => pause('hover', false)}
          onFocus={() => pause('focus', true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
              pause('focus', false)
          }}
        >
          {visible.map((toast) => (
            <ToastItem
              key={toast.id}
              toast={toast}
              onDismiss={() => {
                const inside =
                  typeof document !== 'undefined' && list.current?.contains(document.activeElement)
                dismiss(toast.id)
                if (inside) list.current?.focus()
              }}
              className={join(toastClassName, toast.tone === 'danger' ? dangerToastClassName : '')}
              messageClassName={messageClassName}
              actionClassName={actionClassName}
              dismissClassName={dismissClassName}
              dismissIcon={dismissIcon}
              dismissLabel={message('hozo.toast.dismiss', { message: toast.message })}
            />
          ))}
        </ol>
      </section>
    </>
  )
}

function ToastItem({
  toast,
  onDismiss,
  className,
  messageClassName,
  actionClassName,
  dismissClassName,
  dismissIcon,
  dismissLabel,
}: {
  toast: HozoToast
  onDismiss: () => void
  className?: string
  messageClassName?: string
  actionClassName?: string
  dismissClassName?: string
  dismissIcon: React.ReactNode
  dismissLabel: string
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>) => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    onDismiss()
  }
  return (
    <li className={className} data-hozo-toast-tone={toast.tone} onKeyDown={onKeyDown}>
      <span className={messageClassName}>{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className={actionClassName}
          onClick={() => {
            toast.action?.onPress()
            onDismiss()
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className={dismissClassName}
        aria-label={dismissLabel}
        onClick={onDismiss}
      >
        <span aria-hidden="true">{dismissIcon}</span>
      </button>
    </li>
  )
}

export { HozoToastViewport as ToastViewport, type HozoToastViewportProps as ToastViewportProps }
