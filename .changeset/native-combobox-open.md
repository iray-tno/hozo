---
'@hozo/patterns': minor
'@hozo/behaviors': minor
'@hozo/ui': minor
---

`Combobox` opens when its field is touched on React Native, with every option in the list. It opened only once something had been typed, because the other way to open it is an arrow key. When nothing matches, both platforms now say "No results" instead of drawing an empty box; `emptyMessage` still replaces it, and the pattern takes `emptyClassName`.
