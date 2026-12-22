---
"@hozo/compiler": patch
---

Hozo recognizes `accessibilityValue.now` when a role requires a current value and checks numeric literals against explicit bounds. Web and Native also warn when a switch, radio or menu item radio uses a mixed checked state through either `aria-checked` or `accessibilityState.checked`.
