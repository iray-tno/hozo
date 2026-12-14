---
'@hozo/patterns': minor
---

`SortableScope` lets rows move between the `SortableList`s in it, on Web and
Native. Give each list an `id`; a move between lists calls the scope's
`onMove` with `{ key, from: { list, index }, to: { list, index } }`. By
keyboard, `[` and `]` take a picked-up row to the list before or after, and
on Native the handle offers "Move to {list}" to a screen reader.
