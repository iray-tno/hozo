---
'@hozo/patterns': patch
'@hozo/ui': patch
---

On React Native, every item of a long `Menu` or `ContextMenu` can be reached: the sheet scrolls, where it used to run off the bottom of the screen. `CommandPalette` keeps its list above the keyboard, and stands near the top of the screen as it does on the Web.
