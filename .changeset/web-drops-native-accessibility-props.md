---
'@hozo/compiler': patch
'@hozo/primitives': patch
---

On the Web, `accessible`, `accessibilityActions` and `onAccessibilityAction` no longer reach the DOM. They are React Native's own accessibility props, with no DOM equivalent; a compiled `<TextInput>` or `<View>` passed them through, so React wrote the actions array as an attribute and warned about the handler. A component written once for both platforms can now give a field custom actions without splitting into a `.native.tsx`.
