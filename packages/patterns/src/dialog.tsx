import { shouldRestoreFocus, usePresence } from '@hozo/behaviors'
import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from 'react'

export interface DialogProps {
  /** Whether the dialog is showing. Render is driven by this, not by mounting. */
  open?: boolean
  /**
   * Called when the browser asks for the dialog to close -- Escape, or the
   * form's own dismiss.
   */
  onClose?: () => void
  /**
   * Call `onClose` when the backdrop behind the panel is pressed (#1715).
   *
   * Off by default, as the browser's own `<dialog>` is: a press beside a form
   * that throws its contents away is the surprise. Escape and `onClose` are
   * still the way every user closes it; this is one more, for a pointer.
   */
  closeOnBackdropPress?: boolean
  /**
   * Draws the scrim as an element of the dialog rather than as `::backdrop`,
   * and gives it these classes (#2786).
   *
   * `::backdrop` is gone the moment the dialog closes, so it cannot fade out
   * with the panel. This has the dialog's `data-state`, and the dialog stays
   * until its exit has ended too. It fills the window and lies behind the
   * children, so make the dialog itself a see-through layer and draw the panel
   * inside it. `closeOnBackdropPress` takes a press on it.
   */
  scrimClassName?: string
  /** The dialog's accessible name. */
  accessibilityLabel?: string
  /**
   * The id of an element inside that names it, usually its heading, so the
   * name is not written twice (#1715). `aria-labelledby` here, and it wins
   * over `accessibilityLabel`, as on `Popover`.
   */
  accessibilityLabelledBy?: string
  accessibilityHint?: string
  /**
   * The control to return focus to when the dialog closes, when it should not
   * be whatever had focus at the moment it opened.
   *
   * The native half cannot work this out for itself -- React Native has no
   * `document.activeElement` -- so it takes this prop and restores nothing
   * without it (#462). Here it is an override: given one it wins, left out
   * the element focused when the dialog opened is restored as before.
   */
  restoreFocusTo?: RefObject<HTMLElement | null> | null
  className?: string
  /**
   * The same prop the native half was missing, for the same reason it
   * mattered there: a caller writes it and expects to find the element.
   * Neither half had it, so the asymmetry was invisible until an
   * emulator's accessibility tree showed the dialog with no identifier
   * on it at all (#297).
   */
  testID?: string
  /**
   * @internal The id of what describes it. `AlertDialog` gives this, and it
   * makes the role `alertdialog`: that role is only right with a description,
   * so the two are one prop.
   */
  hozoAlertDescribedBy?: string
  children?: ReactNode
}

/**
 * A modal dialog, the browser's own `<dialog>` opened with `showModal()`.
 *
 * ## Closing is the end of its exit, not the moment `open` turns false
 *
 * `close()` takes the element out of the top layer and the UA hides a
 * `dialog:not([open])`, so nothing can animate after it (#1715). So `open`
 * turning false first sets `data-state="closed"` and leaves the dialog shown,
 * and `close()` and the focus restore wait for the transition or animation that
 * state starts -- the presence `Popover` has, decision 007. With no exit in the
 * stylesheet, which is the default, it closes at once, as before.
 */
export function Dialog({
  open = false,
  onClose,
  closeOnBackdropPress = false,
  scrimClassName,
  accessibilityLabel,
  accessibilityLabelledBy,
  accessibilityHint,
  restoreFocusTo,
  className,
  testID,
  hozoAlertDescribedBy,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const opener = useRef<Element | null>(null)
  const presence = usePresence(open)
  // Its exit may be the longer one, and without a scrim it has none.
  const scrim = usePresence(open)
  const scrimmed = scrimClassName != null
  const shown = presence.mounted || scrim.mounted
  const restoreTo = useRef(restoreFocusTo)
  restoreTo.current = restoreFocusTo

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    if (open && !dialog.open) {
      opener.current = document.activeElement
      dialog.showModal()
      return
    }
    if (!shown && dialog.open) {
      dialog.close()
      restore(restoreTo.current?.current ?? opener.current)
      opener.current = null
    }
  }, [open, shown])

  // Unmounted while open, or while it is still animating out: the element
  // leaves the top layer with it, and focus goes back as a close would send it.
  // The element is read at mount: React has cleared the ref by the time this
  // cleanup runs.
  useEffect(() => {
    const dialog = ref.current
    return () => {
      if (dialog?.open) restore(restoreTo.current?.current ?? opener.current)
    }
  }, [])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const onCancel = (event: Event) => {
      event.preventDefault()
      onClose?.()
    }
    dialog.addEventListener('cancel', onCancel)
    return () => dialog.removeEventListener('cancel', onCancel)
  }, [onClose])

  /**
   * A press on `::backdrop` arrives as a click on the `<dialog>` itself, and
   * so does one on the panel's own padding. Only a point outside the panel's
   * box is the backdrop. A click from the keyboard has no point (`detail` 0)
   * and is never one.
   *
   * The press has to start there too. Selecting text in a field and letting
   * go past the panel's edge clicks the `<dialog>` outside its box, and that
   * is not a request to throw the form away.
   *
   * A scrim of its own is the backdrop wherever it is hit: it lies under the
   * children, so a press that reaches it missed them.
   */
  const pressedBackdrop = useRef(false)
  const onBackdropPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressedBackdrop.current = onBackdrop(event, scrimmed)
  }
  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (pressedBackdrop.current && event.detail !== 0 && onBackdrop(event, scrimmed)) onClose?.()
  }
  const backdrop = closeOnBackdropPress && open

  const { ref: presenceRef } = presence
  const setRef = useCallback(
    (node: HTMLDialogElement | null) => {
      ref.current = node
      presenceRef(node)
    },
    [presenceRef],
  )

  return (
    <dialog
      ref={setRef}
      role={hozoAlertDescribedBy ? 'alertdialog' : undefined}
      aria-describedby={hozoAlertDescribedBy}
      className={className}
      aria-label={accessibilityLabelledBy ? undefined : accessibilityLabel}
      aria-labelledby={accessibilityLabelledBy}
      aria-description={accessibilityHint}
      data-testid={testID}
      data-state={presence.state}
      onTransitionEnd={presence.onTransitionEnd}
      onAnimationEnd={presence.onAnimationEnd}
      onPointerDown={backdrop ? onBackdropPointerDown : undefined}
      onClick={backdrop ? onBackdropClick : undefined}
    >
      {scrimmed ? (
        <div
          ref={scrim.ref}
          aria-hidden
          className={scrimClassName}
          data-state={scrim.state}
          onTransitionEnd={scrim.onTransitionEnd}
          onAnimationEnd={scrim.onAnimationEnd}
          // Over the window, and under the other children without their having
          // to be positioned. A margin would come from a `space-y-*`.
          style={{ position: 'fixed', inset: 0, zIndex: -1, margin: 0 }}
        />
      ) : null}
      {children}
    </dialog>
  )
}

/** Whether a pointer event landed on the scrim, or outside the panel's box. */
function onBackdrop(event: MouseEvent<HTMLDialogElement>, scrimmed: boolean) {
  const dialog = event.currentTarget
  if (scrimmed && event.target === dialog.firstElementChild) return true
  if (event.target !== dialog) return false
  const { left, right, top, bottom } = dialog.getBoundingClientRect()
  const { clientX: x, clientY: y } = event
  return x < left || x > right || y < top || y > bottom
}

function restore(previous: Element | null) {
  if (
    previous instanceof HTMLElement &&
    shouldRestoreFocus({
      focusable: previous.isConnected && !previous.hasAttribute('disabled'),
    })
  ) {
    previous.focus()
  }
}

export { Dialog as HozoDialog, type DialogProps as HozoDialogProps }
