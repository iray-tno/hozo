---
'@hozo/compiler': patch
'@hozo/ui': patch
---

Classes that cost nothing on React Native no longer stop its build. A cursor
shape it lacks (`cursor-not-allowed`, `cursor-grab`) becomes `cursor: 'auto'`
with no report, and a `transition-*` with nothing to animate is one warning
instead of an error per declaration. A layout that would come out wrong is still
an error.

`@hozo/ui`'s Button, Input and Combobox show the "not allowed" cursor on the Web
when disabled, as the other controls do.
