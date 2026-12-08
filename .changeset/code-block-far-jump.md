---
'@hozo/patterns': patch
---

On Native, `CodeBlock`'s `scrollToLine` now reaches a line far past the mounted ones in a windowed block. Once one row of each kind has been measured, the list is given every row's offset, so it jumps straight to the line instead of crawling there a batch at a time; the line is then mounted in time to be focused. Lines that wrap, or rows that turn out not to match, keep the old behaviour. `scrollToLine` also no longer focuses the hidden copy of the widest line, which reads nothing.
