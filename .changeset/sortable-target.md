---
'@hozo/behaviors': minor
'@hozo/patterns': minor
---

`SortableTarget` is something a `SortableList` row is dropped on, such as a
folder or a trash can, in the same `SortableScope`. It is reached by pointer,
by `[` and `]`, and on Native by a "Drop on {target}" action, and calls its
`onDrop` with `{ key, from }`.

A dragged row is now followed from where it was pressed, not from the middle
of its handle: which list or target it is over, and which edge scrolls, go by
the pointer itself. `useDrag1D` tells `canStart` that point.
