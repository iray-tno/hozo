---
'@hozo/patterns': patch
'@hozo/typography': patch
'@hozo/ui': patch
'@hozo/core': patch
---

`CodeBlock` takes a `ref` to a new `CodeBlockHandle`. Its `scrollToLine(line)` scrolls the block until that line is in the middle, on the Web and on React Native, whether or not the block is windowed. `line` is the number the gutter shows; a number past either end goes to that end. On React Native it also moves screen-reader focus to the line, so TalkBack or VoiceOver reads it and goes on from there.
