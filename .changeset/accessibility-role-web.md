---
'@hozo/compiler': patch
'@hozo/primitives': patch
---

`View`, `Text` and `Image` from `@hozo/core` now take `accessibilityRole` in their Web types, which the compiler already accepted. On the Web, a role known only at runtime (`accessibilityRole={role}`, or one in a spread) now becomes `role`; it used to be copied onto the element as `accessibilityRole`.
