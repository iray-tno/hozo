---
'@hozo/semantics': minor
'@hozo/engine': minor
'@hozo/compiler': minor
---

`ListItem` takes an `onPress`: a press anywhere in the row, for a pointer or a finger, while the row stays a `listitem`, is not a tab stop and is not a button its own controls would be nested in. The keyboard and screen-reader path is a control inside the row; a press on that control is the control's and not the row's, on Native by the responder and on the Web by `hozoRowPress`. The compiler warns (`A11Y_PRESS_WITHOUT_KEYBOARD`) when a row it can read in full has a row press and no control.
