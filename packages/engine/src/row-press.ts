// A press on a list row, as React Native's responder decides it (#2500).
//
// On Native a `ListItem`'s `onPress` is the row taking the responder, and a
// control inside the row is asked first: pressing the row's own button runs
// the button and not the row. A DOM click bubbles instead, so the same row
// would run both -- and Enter on that button, which the browser turns into a
// click, would select the row from the keyboard path the row press is meant
// to leave alone. This keeps the Web to the Native rule: a click that landed
// on a control inside the row is that control's.

/** What already answers a press by itself, short of the row. */
const CONTROL =
  'a[href],button,input,select,textarea,summary,label,' +
  '[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],' +
  '[role=menuitem],[role=option],[role=tab],[contenteditable=""],[contenteditable=true],' +
  '[tabindex]:not([tabindex="-1"])'

interface RowEvent {
  target: EventTarget | null
  currentTarget: EventTarget | null
}

export function hozoRowPress<E extends RowEvent>(
  onPress: ((event: E) => void) | undefined,
): ((event: E) => void) | undefined {
  if (!onPress) return undefined
  return (event) => {
    const { target, currentTarget: row } = event
    if (typeof Element !== 'undefined' && target instanceof Element && row instanceof Element) {
      const control = target.closest(CONTROL)
      if (control && control !== row && row.contains(control)) return
    }
    onPress(event)
  }
}
