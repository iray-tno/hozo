---
"@hozo/form": patch
"@hozo/ui": patch
---

On React Native, a control in a `Field` with an `error` now gets its error look, such as the red border of `Input`. `Field` handed over the error's text and never said the control was invalid, so only the Web drew it.
