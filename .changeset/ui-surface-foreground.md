---
'@hozo/ui': patch
---

`Card`, `Accordion`, `Toolbar`, `Tree`, and the popups of `Menu`, `Listbox` and `Combobox` now set their text colour (`text-hozo-text-body`) as well as their background, like `Dialog`, `Drawer` and `Popover` already did. In dark mode their background turns dark; text that sets no colour of its own, such as a chart's legend and axis labels, kept the page's colour, and on a page that set none that was black on dark: 1.14:1. A chart in a dark `Card` now reads at 9.55:1, and at 5.75:1 in light mode.
