---
'@hozo/compiler': patch
---

A `TextInput` with a `nativeID` or `id` no longer gets `A11Y_MISSING_ACCESSIBLE_NAME` on Web, because a `<label for>` outside the file may name it. `@hozo/form`'s `Field` labels its render-prop control this way. Native keeps the warning, because React Native has no `for`.
