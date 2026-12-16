---
"@hozo/patterns": patch
"@hozo/core": patch
---

On Android with React Native 0.89 or later, TalkBack says the shape of a `WindowedTable`, "In grid Orders, over a hundred rows, 3 columns", and then the row and the column as either changes, also on a row far past the mounted window. The column's name is no longer part of a cell's own name there, because TalkBack already says it.
