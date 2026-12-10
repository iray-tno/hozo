---
'@hozo/primitives': patch
'@hozo/ui': patch
---

On React Native, `NumberInput`'s field offers a screen reader the `increment` and `decrement` actions, named like its buttons ("Increase Guests"), so the value can be stepped from the field itself. The Web `TextInput` now accepts `accessible`, `accessibilityActions` and `onAccessibilityAction` in its types and drops them, as the compiled one does, instead of writing them to the `<input>`.
