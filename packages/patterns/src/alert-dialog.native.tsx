/**
 * A question that has to be answered before anything else (#2929), on React
 * Native: `Dialog`'s `Modal`, with the same parts as the Web half.
 *
 * **A reader starts at the question, not at the safe button.** The Web half
 * puts focus on it, and the browser says the dialog's name and description on
 * the way. Nothing here does that for a `Modal`, so moving a reader's cursor to
 * the button would skip the question. It starts on the title instead, and the
 * safe answer comes before the other one.
 *
 * **The description is the title's hint as well as its own text.** TalkBack
 * reads the title when the `Modal` opens and stops there, and a keyboard's Tab
 * goes from it to the buttons, so what the answer does was never said unless
 * looked for. Measured on an emulator (#2929).
 */

import { hozoTextChildren, useHozoMessage } from '@hozo/behaviors'
import { hozoClasses } from '@hozo/engine/project'
import type { ComponentRef, ReactNode, RefObject } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useAlertAnswer } from './alert-dialog-answer.ts'
import { Dialog } from './dialog.native.tsx'
import { PatternScrollContainer } from './scroll-container.native.tsx'
import { nonControlSlotConstants as nonControlSlotFacts } from './slot-facts.native.ts'
import { splitTextStyle, wholeText } from './text-style.native.ts'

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
   * The control to put accessibility focus back on when it closes. React
   * Native cannot say what had it, so nothing is restored without this.
   */
  restoreFocusTo?: RefObject<ComponentRef<typeof View> | null> | null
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

interface InteractionState {
  pressed?: boolean
  hovered?: boolean
  focused?: boolean
}

const still = (classes?: string) => splitTextStyle(hozoClasses(classes, nonControlSlotFacts))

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
  const message = useHozoMessage()
  const { pending, confirm, cancel } = useAlertAnswer(open, onConfirm, onCancel)
  const [panelBox, panelText] = still(panelClassName)
  const [actionsBox] = still(actionsClassName)
  const words = wholeText(children)

  const button = (label: string, classes: string | undefined, busy: boolean, press: () => void) => {
    const look = (interaction: InteractionState) =>
      splitTextStyle(
        hozoClasses(classes, {
          ...interaction,
          disabled: pending,
          enabled: !pending,
          readOnly: true,
          'aria-disabled': false,
          'aria-selected': false,
          'aria-checked': false,
        }),
      )
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: pending, busy }}
        disabled={pending}
        style={(interaction) => look(interaction)[0]}
        onPress={press}
      >
        {(interaction) => <Text style={[panelText, look(interaction)[1]]}>{label}</Text>}
      </Pressable>
    )
  }

  return (
    <Dialog
      open={open}
      onClose={cancel}
      accessibilityLabel={title}
      restoreFocusTo={restoreFocusTo}
      className={className}
      scrimClassName={scrimClassName}
      testID={testID}
    >
      <PatternScrollContainer enabled style={panelBox}>
        <Text
          accessibilityRole="header"
          accessibilityHint={description}
          style={[panelText, still(titleClassName)[1]]}
        >
          {title}
        </Text>
        <Text style={[panelText, still(descriptionClassName)[1]]}>{description}</Text>
        {words === undefined ? (
          hozoTextChildren(children, panelText)
        ) : (
          <Text style={panelText}>{words}</Text>
        )}
        <View style={actionsBox}>
          {button(
            message('hozo.alertDialog.cancel', {}, cancelLabel),
            cancelClassName,
            false,
            cancel,
          )}
          {button(confirmLabel, confirmClassName, pending, confirm)}
        </View>
      </PatternScrollContainer>
    </Dialog>
  )
}

export { HozoAlertDialog as AlertDialog, type HozoAlertDialogProps as AlertDialogProps }
