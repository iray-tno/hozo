---
"@hozo/semantics": patch
"@hozo/core": patch
---

On Android with React Native 0.89 or later, TalkBack says the shape of a `scrollable` `Table`, "In grid Orders, 3 rows, 2 columns", and then the row and the column as either changes. The column's name is no longer part of a cell's own name there, because TalkBack already says it.
