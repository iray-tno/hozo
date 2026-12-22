---
"@hozo/compiler": patch
---

The compiler now warns when a literal ARIA state is invalid for a component's role, just as it does for the corresponding `accessibilityState` key. For example, a Button with `aria-selected="true"` reports `ARIA_PROP_NOT_ALLOWED`.
