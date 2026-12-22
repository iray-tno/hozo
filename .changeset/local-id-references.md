---
"@hozo/compiler": patch
---

Hozo warns about blank ID references, a local React `useId()` reference with no target, and multiple `nativeID` targets sharing the same local ID. The binding checks apply only when every use is visible in one JSX tree.
