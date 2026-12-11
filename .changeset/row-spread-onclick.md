---
'@hozo/primitives': patch
'@hozo/semantics': patch
---

A `ListItem` or `TableRow` whose spread holds both `onPress` and `onClick` now keeps `onClick` and warns once that `onPress` is unused, as the named pair already did. Before, the row press replaced the spread's `onClick` without a word.
