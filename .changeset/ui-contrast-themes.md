---
'@hozo/ui': patch
---

In a Windows contrast theme, a control that said its state with a fill now shows it. The browser drops such fills there, so `Switch`, `Progress`, the rail of `Slider` and the dash of a partly checked `Checkbox` could not be seen, and nothing told the chosen `Radio`, tab, pressed `Chip` or active command from the others. In `SegmentedControl`, `Pagination`, `Listbox`, `Select`, `Combobox` with `multiple`, `Tree`, `Calendar`, the date pickers and `Stepper`, only bold text was left. They now use the theme's own colours for what is chosen and for what is disabled, and the current dot of `Carousel`'s picker is a larger one. The ordinary look and React Native do not change.
