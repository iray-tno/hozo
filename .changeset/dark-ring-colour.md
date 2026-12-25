---
'@hozo/compiler': patch
---

On the Web, a ring, shadow or gradient in a theme colour with a `--dark` value takes that value in the dark. `ring-brand`, `shadow-brand`, `from-brand` and their like kept the light colour when the class list was read at run time, and a compiled list did when another condition wrote the same ring, shadow or gradient, as in `ring-2 ring-brand hover:ring-red-500`.
