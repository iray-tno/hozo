---
'@hozo/typography': patch
'@hozo/ui': patch
---

On React Native, each code line in `CodeLines` and `CodeBlock` is now selectable text, so part of the code can be copied. A selection stays inside one line; on iOS it takes the whole line. `Markdown`'s code blocks now show `CodeBlock`'s copy button. On the Web it appears wherever the browser has a clipboard. On React Native it appears once the app supplies one with `CodeClipboardProvider`.
