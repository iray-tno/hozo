---
'@hozo/ui': patch
---

Add `Markdown`, imported from `@hozo/ui/markdown`. It draws Markdown that arrives while the app runs, such as an agent's reply, with Hozo components, the same on the Web and React Native. It supports headings, emphasis, strikethrough, inline code, lists (including task lists), quotes, rules and fenced code. Text cut off partway, as a stream delivers it, renders as far as it has arrived. Raw HTML is dropped, images show their alternative text, and links show their text without navigating yet. The parser (marked's lexer, about 17 KB gzipped) is bundled only by apps that import this entry point.
