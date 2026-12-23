---
'@hozo/semantics': patch
'@hozo/ui': patch
---

On React Native, a button or link in a `TableCell` keeps its own focus for a screen reader. The cell was read as one element, so VoiceOver could not reach the control inside it. In `Markdown`, a table cell with bold text or code is now read with its column's name, and a bold header names the cells under it.
