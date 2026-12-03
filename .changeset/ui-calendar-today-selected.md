---
'@hozo/ui': patch
---

A selected today is readable in the calendars. Its underline is drawn in `on-accent` on the accent fill, where it used to be the fill's own colour and could not be seen, and on React Native the number takes the cell's colour for its state (on the fill, in a range, outside the month), as it already did on the Web.
