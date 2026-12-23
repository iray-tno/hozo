---
'@hozo/semantics': patch
---

Keep a `Table` visible on React Native when its contents change. After a change it waited for a layout event that React Native does not repeat for a cell whose size stayed the same, and a table no wider than its columns stayed invisible. Cells are now measured before anything is drawn, so an update no longer blinks either. A cell holding more than text is measured again when its `key` changes.
