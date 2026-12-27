/**
 * An alert dialog with a look, wearing `@hozo/patterns`.
 *
 * The behaviour is theirs: the role, the name and description it needs, focus
 * on the safe answer, and one answer at a time. This file draws `Dialog`'s
 * panel and two of `Button`'s tones.
 *
 * ## The scrim is an element here, and `::backdrop` on `Dialog`
 *
 * `backdrop:` classes reach React Native through the compiler, which knows
 * `Dialog` and not this. So the dialog is a see-through layer over the window,
 * and the scrim and the panel are drawn in it, on both platforms.
 *
 * ## Why the buttons' classes are written out again
 *
 * The pattern draws its own two buttons, because it has to disable them and
 * put focus on one. `Button`'s class lists are literals so that two tools can
 * read them without running the code, and these are for the same reason.
 */

import { cx } from '@hozo/core'
import { AlertDialog as AlertDialogPattern, type AlertDialogProps } from '@hozo/patterns'

export type HozoAlertDialogTone = 'accent' | 'danger'

export interface HozoAlertDialogProps
  extends Omit<
    AlertDialogProps,
    | 'scrimClassName'
    | 'panelClassName'
    | 'titleClassName'
    | 'descriptionClassName'
    | 'actionsClassName'
    | 'confirmClassName'
    | 'cancelClassName'
  > {
  /** `danger` for what cannot be undone. It colours the confirming button. */
  tone?: HozoAlertDialogTone
  /** Added to the panel. */
  className?: string
}

/**
 * `open:flex`, not `flex`: the browser hides a closed `<dialog>` with
 * `display: none`, which a plain `flex` would undo.
 */
const layer =
  'm-0 box-border h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-4 open:flex backdrop:bg-transparent'

const scrim = 'bg-hozo-scrim/50'

const panel =
  'box-border flex w-full max-w-md max-h-[85vh] flex-col gap-3 overflow-y-auto rounded-hozo-panel border border-hozo-border bg-hozo-surface p-6 text-hozo-text shadow-hozo-surface outline-none'

const title = 'm-0 text-lg font-bold text-hozo-text'

const description = 'm-0 text-sm text-hozo-text-body'

const actions = 'flex flex-row flex-wrap justify-end gap-2 pt-3'

const CONFIRM: Record<HozoAlertDialogTone, string> = {
  accent:
    'inline-flex items-center justify-center font-semibold rounded-hozo-control border-0 px-4 py-3 text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-accent text-hozo-on-accent hover:bg-hozo-accent-hover active:opacity-80 disabled:bg-hozo-surface-raised web:forced-colors:border',
  danger:
    'inline-flex items-center justify-center font-semibold rounded-hozo-control border-0 px-4 py-3 text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-danger text-hozo-on-danger hover:bg-hozo-danger-text active:opacity-80 disabled:bg-hozo-surface-raised web:forced-colors:border',
}

const cancel =
  'inline-flex items-center justify-center font-semibold rounded-hozo-control border border-hozo-border-strong px-4 py-3 text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus disabled:cursor-not-allowed disabled:text-hozo-text-subtle bg-hozo-surface text-hozo-text-body hover:bg-hozo-surface-hover active:opacity-80 disabled:bg-hozo-surface-raised'

function StyledAlertDialog({ tone = 'accent', className, ...rest }: HozoAlertDialogProps) {
  return (
    <AlertDialogPattern
      {...rest}
      className={layer}
      scrimClassName={scrim}
      panelClassName={cx(panel, className)}
      titleClassName={title}
      descriptionClassName={description}
      actionsClassName={actions}
      confirmClassName={CONFIRM[tone]}
      cancelClassName={cancel}
    />
  )
}

export {
  type HozoAlertDialogProps as AlertDialogProps,
  type HozoAlertDialogTone as AlertDialogTone,
  StyledAlertDialog as AlertDialog,
  StyledAlertDialog as HozoAlertDialog,
}
