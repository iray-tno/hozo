---
'@hozo/patterns': minor
---

`SortableList` slides its rows when the app changes the order itself, not only
when a row is dropped or moved by its handle: an undo, a "Sort" button or a
shortcut in a row's own field. Reduced motion turns it off, as it does the other
slides.

It also takes `ordered`, which renders `<ol>` on the Web, as `List` does.
