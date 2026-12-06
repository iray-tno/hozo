---
'@hozo/compiler': patch
---

`whitespace-pre-wrap` now compiles on React Native. Native text already keeps newlines and runs of spaces, so nothing is emitted there, and a runtime string with newlines breaks the same on the Web and on Native. `whitespace-pre-line` is still refused, and its message now points to `whitespace-pre-wrap` (decision 016).
