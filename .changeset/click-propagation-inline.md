---
'@hozo/compiler': patch
---

A View that only stops click propagation in an inline handler no longer triggers missing keyboard or nested control warnings on Web and Native. The handler still runs, and a control higher in the tree still counts for nesting.
