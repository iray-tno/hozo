---
'@hozo/behaviors': patch
'@hozo/patterns': patch
'@hozo/ui': patch
---

`Combobox` takes `multiple`: the list stays open after a choice, what is chosen is listed before the field with a remove button each, and Backspace in an empty field removes the last. `value` and `onValueChange` then hold an array, as `Listbox`'s do. A `Combobox` without it renders as before.
