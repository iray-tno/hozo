---
'@hozo/ui': patch
---

`Markdown`'s paragraphs and list markers take their size and colour from the class on `Markdown`, so `className="text-sm text-hozo-text-subtle"` styles the whole text. A line break inside a paragraph now shows as a space on React Native, as it does on the Web, instead of breaking the line.
