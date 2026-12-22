---
'@hozo/compiler': patch
---

A pressable's `text-*` reaches a caller's nested `Text` on Native through `export * from`. A project's own barrel (`export * from './button'`) and a package's entry were followed only through named re-exports, so the text drew without the color and size the component hands it. As in ES modules, a file's own export wins over a star, and two definitions under one name export neither.
