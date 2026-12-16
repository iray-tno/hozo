---
"@hozo/semantics": patch
"@hozo/patterns": patch
"@hozo/primitives": patch
"@hozo/engine": patch
"@hozo/core": patch
---

On Android with React Native 0.89 or later, TalkBack no longer counts the rows of a `Table` or `WindowedTable` inside a `FlatList` as items of that list. A cell was read as "Coffee, 1 of 60".
