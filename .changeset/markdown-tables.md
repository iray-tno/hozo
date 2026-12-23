---
'@hozo/ui': minor
'@hozo/semantics': minor
'@hozo/compiler': minor
---

`Markdown` draws tables, with each column aligned as the text asks, instead of showing their source. `<br>` in Markdown breaks a line.

`Table`'s `scrollable` now works on the Web: a table too wide for its container scrolls sideways in a box of its own. Before, the prop reached the `<table>` as an unknown attribute. `TableHead` and `TableCell` in `@hozo/ui` also take `align="center"`.
