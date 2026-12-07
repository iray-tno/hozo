---
'@hozo/a2ui': patch
---

Fix React Native typechecking for `Modal` focus-restoration refs (`ModalOpenerRef` inferred from `Dialog`'s `restoreFocusTo`) and route internal `zod@4` imports to CommonJS under the `react-native` condition (`#zod`) so bare React Native projects bundle `@hozo/a2ui` with Metro out of the box.
