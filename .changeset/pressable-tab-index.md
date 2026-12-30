---
'@hozo/primitives': minor
'@hozo/patterns': minor
'@hozo/ui': minor
---

An uncompiled `Pressable` on the Web keeps the `tabIndex` it is given, as a compiled one does; it was always 0. `View` takes `onFocus`, `onBlur` and `onKeyDown`, and `Checkbox` takes `ref` and `tabIndex`.
