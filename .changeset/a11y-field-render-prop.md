---
'@hozo/compiler': patch
---

On Web, `A11Y_MISSING_ACCESSIBLE_NAME` now follows a `TextInput`'s `nativeID` to where it came from. An id passed in, such as the one `@hozo/form`'s `Field` hands its render prop, may be labelled wherever it came from, so the warning is no longer raised. An id made in the file (a literal, or a `useId()` local used nowhere else) that no `<label htmlFor>` or `accessibilityLabelledBy` in the file points at is still reported, now with a message saying so. Native is unchanged, because React Native has no `for`.
