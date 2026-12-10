---
'@hozo/compiler': patch
'@hozo/primitives': patch
---

A compiled primitive on the Web now treats React Native's touch and layout props the way the uncompiled one does. `hitSlop`, `android_ripple`, `collapsable`, `keyboardAppearance` and `placeholderTextColor` no longer reach the DOM as attributes nothing reads. A `TextInput`'s `accessibilityLabelledBy` becomes `aria-labelledby`, so the field keeps the label it points at.
