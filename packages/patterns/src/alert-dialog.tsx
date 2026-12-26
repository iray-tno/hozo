/**
 * A question that has to be answered before anything else (#2929): `Dialog`,
 * with the `alertdialog` role and the parts that role needs.
 *
 * - **Focus starts on the safe answer.** Enter pressed out of habit, or a
 *   moment too late, declines.
 * - **The scrim is not an answer.** `Dialog` can close on a press beside it;
 *   this has no prop for it.
 * - **The title and the description are required**, because they are what a
 *   screen reader says when it opens. `alertdialog` with no description is
 *   announced as a name and two buttons.
 */

import { useHozoMessage } from '@hozo/behaviors'
import { type ReactNode, type RefObject, useEffect, useId, useRef } from 'react'
import { useAlertAnswer } from './alert-dialog-answer.ts'
import { Dialog } from './dialog.tsx'

export interface HozoAlertDialogProps {
  /** Whether it is showing. */
  open?: boolean
  /** The question. It names the dialog. */
  title: string
  /** What answering does, and whether it can be undone. It describes the dialog. */
  description: string
  /** What the confirming button says. A verb, as in "Delete", not "OK". */
  confirmLabel: string
  /** What the safe button says. "Cancel" unless given. */
  cancelLabel?: string
  /**
   * Called when the person confirms. It does not close the dialog; `open` does.
   *
   * Return a promise and both buttons are disabled until it settles, so it
   * cannot be confirmed twice. When it rejects the dialog is still open: say
   * what went wrong in `children`.
   */
  onConfirm?: (() => void) | (() => Promise<unknown>)
  /**
   * Called when the person declines: the safe button, Escape, or Android's
   * Back. A press on the scrim is not an answer, and calls nothing.
   */
  onCancel?: () => void
  /** Anything between the description and the buttons, such as an error. */
  children?: ReactNode
  /**
   * The control to return focus to when it closes. Here it is an override, as
   * on `Dialog`: without it, what had focus when it opened gets it back.
   */
  restoreFocusTo?: RefObject<HTMLElement | null> | null
  /** The layer over the window that the panel is placed in. */
  className?: string
  /** The scrim behind the panel. */
  scrimClassName?: string
  panelClassName?: string
  titleClassName?: string
  descriptionClassName?: string
  /** The row the two buttons are in. */
  actionsClassName?: string
  confirmClassName?: string
  cancelClassName?: string
  testID?: string
}

export function HozoAlertDialog({
  open = false,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  children,
  restoreFocusTo,
  className,
  scrimClassName = '',
  panelClassName,
  titleClassName,
  descriptionClassName,
  actionsClassName,
  confirmClassName,
  cancelClassName,
  testID,
}: HozoAlertDialogProps) {
  const id = useId()
  const message = useHozoMessage()
  const { pending, confirm, cancel } = useAlertAnswer(open, onConfirm, onCancel)
  const panel = useRef<HTMLDivElement>(null)
  const safe = useRef<HTMLButtonElement>(null)
  const confirming = useRef<HTMLButtonElement>(null)

  // `Dialog`'s own effect has run by now, being the child's, so the element is
  // modal and its opener is remembered. Said outright rather than left to the
  // browser, which would choose a scrollable panel or a field in `children`.
  useEffect(() => {
    if (open) safe.current?.focus()
  }, [open])

  // Disabling the button that was pressed drops focus on the page behind. The
  // panel holds it meanwhile, and a failure gives it back to the button.
  const wasPending = useRef(false)
  useEffect(() => {
    if (pending) panel.current?.focus()
    else if (wasPending.current && open) confirming.current?.focus()
    wasPending.current = pending
  }, [pending, open])

  // `cancel` is refused while a confirmation is being carried out, and the
  // browser closes a dialog on the second Escape whatever its `cancel` event
  // was told. Taking the key means there is no request to refuse.
  useEffect(() => {
    if (!pending) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [pending])

  return (
    <Dialog
      open={open}
      onClose={cancel}
      hozoAlertDescribedBy={`${id}-description`}
      accessibilityLabelledBy={`${id}-title`}
      restoreFocusTo={restoreFocusTo}
      className={className}
      scrimClassName={scrimClassName}
      testID={testID}
    >
      <div ref={panel} tabIndex={pending ? -1 : undefined} className={panelClassName}>
        <h2 id={`${id}-title`} className={titleClassName}>
          {title}
        </h2>
        <p id={`${id}-description`} className={descriptionClassName}>
          {description}
        </p>
        {children}
        <div className={actionsClassName}>
          <button
            ref={safe}
            type="button"
            className={cancelClassName}
            disabled={pending}
            // What a `disabled:` class asks for here: see `accordion.tsx`.
            data-hozo-disabled={pending ? '' : undefined}
            onClick={cancel}
          >
            {message('hozo.alertDialog.cancel', {}, cancelLabel)}
          </button>
          <button
            ref={confirming}
            type="button"
            className={confirmClassName}
            disabled={pending}
            data-hozo-disabled={pending ? '' : undefined}
            aria-busy={pending || undefined}
            onClick={confirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

export { HozoAlertDialog as AlertDialog, type HozoAlertDialogProps as AlertDialogProps }
