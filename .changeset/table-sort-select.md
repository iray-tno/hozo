---
'@hozo/behaviors': patch
'@hozo/patterns': patch
'@hozo/semantics': patch
'@hozo/ui': patch
---

`Table` can sort and choose rows. `TableSortHead` is a header that is a button, with `aria-sort` on the Web and the direction in its name on React Native. `useRowSelection` holds which rows are chosen, for the checkboxes `TableSelectHead` and `TableSelectCell` draw. The application puts its own rows in order. A table that uses none of them renders as before.
