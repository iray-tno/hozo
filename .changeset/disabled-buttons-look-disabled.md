---
'@hozo/core': patch
'@hozo/patterns': patch
'@hozo/ui': patch
---

On the Web, buttons that cannot be pressed look it in two more components: the previous and next buttons of `Carousel` at either end, and both buttons of `AlertDialog` while it waits for `onConfirm`. Their `disabled:` classes were in the stylesheet and never applied. A `disabled:` class that you pass to one of these, or to the handle of `SortableList`, applies now as well.
