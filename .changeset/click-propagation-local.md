---
'@hozo/compiler': patch
---

A View whose `onClick` references a local immutable `const` or `function` binding that only calls `stopPropagation()` on its event is treated the same as an inline propagation guard. Imported, reassigned, shadowed, or multi-step handlers still warn.
