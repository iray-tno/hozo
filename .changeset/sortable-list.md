---
'@hozo/patterns': minor
---

Add `SortableList` and `SortableHandle`, a list the user reorders by dragging a
handle, on Web and Native with one API (RFC 023). The list is controlled: it
reports `{ key, from, to }` through `onReorder` and renders the order you pass
back, so an app can refuse a move. Rows slide into place on both platforms,
and not under reduced motion. On Web a handle is a button that picks its row up
with Space or Enter, moves it with the arrow keys, and drops it with Space,
Enter or Tab, with every step announced; Alt+arrow moves a row one place
without picking it up. On Native the handle offers Move up, Move down, Move to
top and Move to bottom as accessibility actions, so TalkBack and VoiceOver can
reorder without a drag.
