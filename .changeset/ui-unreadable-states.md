---
'@hozo/ui': patch
---

An item that is chosen and disabled can be read, and looks disabled, on the Web and React Native. In `SegmentedControl` and `Calendar` its words had almost the colour of the fill behind them. In `Tabs`, `Listbox`, `Tree`, `Select`, `Chip`, a `Combobox` of several and a range in `Calendar` it looked as if it could still be changed. It is now grey, with the fill, line or weight that says it is the chosen one.

In `Calendar`, a chosen day of another month can be read, and the names of the weekdays have a colour of their own: they were black on a dark calendar when the page set no text colour, and always were on React Native. A disabled command in `CommandPalette` is grey, and a disabled `Chip` no longer answers the pointer.
