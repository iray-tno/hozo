---
'@hozo/primitives': minor
---

`View` takes `focusable` and `tabIndex` on the Web, as it already does on React Native, so a container that is not a control (a scrollable region a keyboard user has to reach) can be a tab stop. A `focusable` in a spread onto a compiled `View` becomes `tabIndex` too, instead of reaching the `<div>` as an attribute nothing reads.
