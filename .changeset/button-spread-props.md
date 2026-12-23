---
'@hozo/primitives': patch
'@hozo/ui': patch
---

A compiled `Button` keeps `aria-current`, `aria-pressed`, `aria-roledescription` and `onPointerDown` when they reach it in a spread, as the uncompiled one does. `Button` from `@hozo/ui` passes its props on that way, so it lost all four.
