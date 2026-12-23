---
'@hozo/ui': patch
'@hozo/semantics': patch
'@hozo/compiler': patch
---

Make `@hozo/ui`'s `Table` a real table on React Native. Its rows were all read as the first one, no cell was named with its column, and each column was sized from whichever cell was measured last. Text styles on `Table`, a section or a row now reach the cells inside it, as they do on the Web. Body text was drawn in the platform's default colour instead of the theme's.
