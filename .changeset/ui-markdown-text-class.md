---
'@hozo/ui': patch
---

`Markdown` takes `textClassName` for the size, weight and colour of its paragraphs and list markers. A class given to `className` styles only the box on React Native, which passes no text style down from a `View`. A line break inside a paragraph now shows as a space on React Native, as it does on the Web, instead of breaking the line.
