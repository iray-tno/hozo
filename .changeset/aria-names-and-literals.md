---
"@hozo/compiler": patch
---

Hozo now warns about unrecognized `aria-*` attribute names and invalid literal values such as `aria-expanded="yes"` on both Web and Native. The diagnostic points to the attribute. The compiler leaves dynamic values and the emitted props alone.
