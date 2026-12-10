---
'@hozo/semantics': minor
'@hozo/primitives': minor
'@hozo/compiler': minor
---

`TableRow` takes `onPress`, with the same contract as `ListItem`'s. It is a press anywhere in the row, for a pointer or a finger. A press on a control inside the row stays that control's, so a row that toggles its own checkbox needs no `closest('[role="checkbox"]')` guard. The row stays a row and is not a tab stop. The compiler warns (`A11Y_PRESS_WITHOUT_KEYBOARD`) when a row it can read in full has a row press and no control.

`TableRow` also forwards `ref`, and `TableRow` and `TableCell` now write `testID` and `data-*` props to their elements. A row's spread, such as `@hozo/ui`'s styled `TableRow` writes, now carries `onPress` as the row press. Before, the handler reached the `<tr>` or `<li>` as an unknown prop and never ran.
